import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getBuiltinPack, runBuiltinCheck } from "../../src/packs/index";

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function repo(files: Record<string, string>): string {
  const cwd = mkdtempSync(join(tmpdir(), "gates-ci-wf-"));
  dirs.push(cwd);
  mkdirSync(join(cwd, ".github", "workflows"), { recursive: true });
  for (const [name, body] of Object.entries(files)) writeFileSync(join(cwd, ".github", "workflows", name), body);
  return cwd;
}

async function run(handler: string, cwd: string) {
  return runBuiltinCheck(handler, {}, { cwd, subjectSha: "0".repeat(40), actor: "test", changedFiles: [], env: {} });
}
const TAG = "security-surface/ci-unreviewed-tag-deploy";
const SECRET = "security-surface/ci-unprotected-secret-workflow";
const codes = (r: Awaited<ReturnType<typeof run>>) => (r.evidence.diagnostics ?? []).map((d) => d.code);

const UNREVIEWED_TAG = `on:
  push:
    tags: ["v*"]
jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: ./scripts/deploy.sh
        env:
          TOKEN: \${{ secrets.DEPLOY_TOKEN }}
`;
const HARDENED_TAG = `on:
  push:
    tags: ["v*"]
jobs:
  release:
    runs-on: ubuntu-latest
    environment: production
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - run: git merge-base --is-ancestor HEAD origin/main
      - run: ./scripts/deploy.sh
        env:
          TOKEN: \${{ secrets.DEPLOY_TOKEN }}
`;
const BRANCH_SECRET = `on:
  push:
    branches: ["**"]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - run: ./build.sh
        env:
          KEY: \${{ secrets.REDIS_KEY }}
`;
const MAIN_GATED = `on:
  push:
    branches: [main]
jobs:
  build:
    runs-on: ubuntu-latest
    environment: ci-secrets
    steps:
      - run: ./build.sh
        env:
          KEY: \${{ secrets.REDIS_KEY }}
`;

describe("packs/security-surface CI workflow checks", () => {
  // admits: boundary-io: runs the registered handlers against real workflow files on disk in the 1Password tag-deploy and Redis branch-secret shapes, red and green.
  test("unreviewed tag deploy fails, hardened tag deploy passes", async () => {
    const red = await run(TAG, repo({ "release.yml": UNREVIEWED_TAG }));
    expect(red.verdict).toBe("fail");
    expect(codes(red)).toEqual(["ci-unreviewed-tag-deploy"]);
    expect(red.evidence.diagnostics?.[0]?.path).toBe(".github/workflows/release.yml");

    const envOnly = await run(TAG, repo({ "release.yml": HARDENED_TAG.replace("      - run: git merge-base --is-ancestor HEAD origin/main\n", "") }));
    expect(envOnly.verdict).toBe("fail");

    expect((await run(TAG, repo({ "release.yaml": HARDENED_TAG }))).verdict).toBe("pass");
  });

  // admits: boundary-io: same real-file harness for the secret-read check; pins the main-only+environment green shape and per-job gating.
  test("arbitrary-branch secret read fails, main + environment passes", async () => {
    const red = await run(SECRET, repo({ "ci.yml": BRANCH_SECRET }));
    expect(red.verdict).toBe("fail");
    expect(codes(red)).toEqual(["ci-unprotected-secret-workflow"]);
    expect((await run(SECRET, repo({ "ci.yml": MAIN_GATED }))).verdict).toBe("pass");

    const prNoEnv = MAIN_GATED.replace("    environment: ci-secrets\n", "").replace("push:\n    branches: [main]", "pull_request:");
    expect((await run(SECRET, repo({ "ci.yml": prNoEnv }))).verdict).toBe("fail");

    const oneGated = `on: [push]
jobs:
  safe: { runs-on: x, environment: prod, steps: [{ run: "echo \${{ secrets.A }}" }] }
  leaky: { runs-on: x, steps: [{ run: "echo \${{ secrets.B }}" }] }
`;
    const mixed = await run(SECRET, repo({ "ci.yml": oneGated }));
    expect(mixed.evidence.diagnostics?.[0]?.message).toContain("leaky");
    expect(mixed.evidence.diagnostics?.[0]?.message).not.toContain("safe,");
  });

  // admits: boundary-io: pins the false-positive guards (GITHUB_TOKEN, tags-only push, no secrets) and fail-closed handling of bad YAML and a missing dir.
  test("ignores GITHUB_TOKEN and tags-only pushes, fails closed on bad YAML, passes with no workflows dir", async () => {
    const tokenOnly = BRANCH_SECRET.replace("secrets.REDIS_KEY", "secrets.GITHUB_TOKEN");
    expect((await run(SECRET, repo({ "ci.yml": tokenOnly }))).verdict).toBe("pass");
    const tagsOnly = BRANCH_SECRET.replace('branches: ["**"]', 'tags: ["v*"]');
    expect((await run(SECRET, repo({ "ci.yml": tagsOnly }))).verdict).toBe("pass");
    expect((await run(SECRET, repo({ "ci.yml": "on: [push\n  : :" }))).evidence.diagnostics?.[0]?.code).toBe("ci-workflow-unparseable");

    const empty = mkdtempSync(join(tmpdir(), "gates-ci-wf-"));
    dirs.push(empty);
    expect((await run(TAG, empty)).verdict).toBe("pass");
  });

  // admits: algorithmic: the expression tokenizer decides what reads the secrets context; each row is a form GitHub accepts or a lookalike that reads nothing.
  test("sees every way an expression reads secrets, and no lookalike", async () => {
    const verdict = async (value: string) =>
      (await run(SECRET, repo({ "ci.yml": BRANCH_SECRET.replace("${{ secrets.REDIS_KEY }}", JSON.stringify(value)) }))).verdict;
    const reads = [
      "${{ secrets['K'] }}",
      '${{ secrets["K"] }}',
      "${{ secrets[ 'K' ] }}",
      "${{ toJSON(secrets) }}",
      "${{ secrets[matrix.name] }}",
      "${{ SECRETS.* }}",
      "${{ secrets.K || secrets.GITHUB_TOKEN }}",
      "${{ secrets.GITHUB_TOKEN || secrets['K'] }}",
      "${{ format('{0}', secrets.K) }}",
      "${{ format('}}', secrets.K) }}",
      "${{ github.sha }} and ${{ secrets.K }}",
    ];
    const lookalikes = [
      '${{ secrets["GITHUB_TOKEN"] }}',
      "${{ secrets['GITHUB_TOKEN'] }}",
      "${{ secrets . github_token }}",
      "${{ needs.secrets.outputs.K }}",
      "${{ inputs . secrets }}",
      "${{ fromJSON(inputs.x).secrets.K }}",
      "${{ steps.import-secrets.outputs.K }}",
      "${{ contains(github.ref, 'secrets.K') }}",
      "${{ github.sha }} then secrets.K",
    ];
    expect(await Promise.all(reads.map(async (v) => `${v} ${await verdict(v)}`))).toEqual(reads.map((v) => `${v} fail`));
    expect(await Promise.all(lookalikes.map(async (v) => `${v} ${await verdict(v)}`))).toEqual(lookalikes.map((v) => `${v} pass`));
  });

  // admits: registry-wiring: the pack must be resolvable by id with both checks, or `gates eval --pack security-surface@1` fails with unknown_pack.
  test("registers security-surface@1 with both checks", () => {
    expect(getBuiltinPack("security-surface@1")?.checks.map((c) => c.id)).toEqual([TAG, SECRET]);
  });
});
