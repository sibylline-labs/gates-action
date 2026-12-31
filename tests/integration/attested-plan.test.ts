import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runCli } from "../../src/cli/main";
import type { GatesPlan } from "../../src/runner/plan";
import { buildPlanFixture, git, write, type PlanFixture } from "../attested-ci/plan-fixture";

let root: string;
let fx: PlanFixture;
const records = (): string => join(root, "records");

beforeEach(() => {
  const scratch = join(process.cwd(), ".scratch");
  mkdirSync(scratch, { recursive: true });
  root = mkdtempSync(join(scratch, "attested-plan-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

async function cli(args: ReadonlyArray<string>, env: Record<string, string> = {}) {
  const out: Array<string> = [];
  const err: Array<string> = [];
  const code = await runCli(args, {
    stdout: (l) => out.push(l),
    stderr: (l) => err.push(l),
    cwd: fx.repo,
    env: { PATH: process.env.PATH!, HOME: process.env.HOME!, ...env },
  });
  return { code, out: out.join("\n"), err: err.join("\n") };
}

const run = (command: "plan" | "eval", extra: ReadonlyArray<string> = [], env?: Record<string, string>) =>
  cli([command, "--policy", "gates.yaml", "--base", "HEAD", ...(command === "plan" ? ["--json"] : []), ...extra], env);

async function sign(policy?: string): Promise<void> {
  fx = await buildPlanFixture(root, policy);
  const signed = await run("eval", ["--check", "unit/app", "--sign-key", fx.keyPath, "--sign-proof", fx.proofPath, "--out", join(records(), "a.json")]);
  expect(signed.err).toBe("");
  expect(signed.code).toBe(0);
}

async function planned(extra: ReadonlyArray<string> = [], env?: Record<string, string>): Promise<Record<string, GatesPlan["checks"][number]>> {
  const result = await run("plan", ["--skip-attested", records(), ...extra], env);
  expect(result.code).toBe(0);
  return Object.fromEntries((JSON.parse(result.out) as GatesPlan).checks.map((c) => [c.check_id, c]));
}

const POLICY = (accept: string, rule = ""): string => `schema: gates-policy@2
attestation_trust: trust.json
packs: [pack.json]
rules:
  - id: units
${rule}    require:
      - check: unit/app
        accept_attestation: ${accept}
      - check: unit/lib
`;

const CI = { GITHUB_RUN_ID: "42", GITHUB_RUN_ATTEMPT: "1" };

describe("gates plan and eval --skip-attested", () => {
  // admits: integration: a record signed by a pinned signer must skip its check, and only its check.
  test("skips the attested check and runs the other", async () => {
    await sign();
    expect((await cli(["verify-attestation", join(records(), "a.json")])).code).toBe(0);
    const checks = await planned();
    expect(checks["unit/app"]!.decision).toBe("skip");
    expect(checks["unit/lib"]!).toMatchObject({ decision: "run", reason: "not_attested" });
    const matrix = await cli(["plan", "--base", "HEAD", "--skip-attested", records(), "--format", "github-matrix"]);
    expect(JSON.parse(matrix.out)).toEqual({ include: [{ check: "unit/lib", pack: "fixture@1", reason: "not_attested", sampled: false }] });
    const evaluated = await run("eval", ["--skip-attested", records()]);
    expect(evaluated.code).toBe(0);
    expect(evaluated.out).toContain("SKIP (attested tier-c)");
  });

  // admits: integration: a runner that signs elsewhere needs the address a record of this check would carry, and
  // must get none for a check the policy never lets a record stand in for.
  test("names the address of each check a record could stand in for", async () => {
    await sign(POLICY("{ min_tier: tier-c }"));
    const { inputs_sha, env_digest } = JSON.parse(readFileSync(join(records(), "a.json"), "utf8")).attestations[0];
    const checks = Object.fromEntries((JSON.parse((await run("plan")).out) as GatesPlan).checks.map((c) => [c.check_id, c]));
    expect(checks["unit/app"]!).toMatchObject({ reason: "not_attested", inputs_sha, env_digest });
    expect(checks["unit/lib"]!).toEqual({ check_id: "unit/lib", pack: "fixture@1", decision: "run", reason: "no_skip_policy", sampled: false });
  });

  // admits: integration: an edited input must run again and name the file that changed.
  test("an edited input runs, and the changed path is named", async () => {
    await sign();
    write(fx.repo, "app/test.js", "process.exit(0); // edited\n");
    git(fx.repo, "commit", "-q", "-am", "edit");
    expect((await planned())["unit/app"]!).toMatchObject({ reason: "inputs_sha_mismatch", changed_paths: ["app/test.js"] });
    expect((await run("eval", ["--skip-attested", records()])).out).toContain("RUN (inputs_sha_mismatch: app/test.js)");
  });

  // admits: integration: a change that edits the trust file or the policy must not get to name its own signer.
  test("only the base ref pins signers", async () => {
    await sign();
    const unpinned = await cli(["plan", "--policy", "gates.yaml", "--skip-attested", records(), "--json"]);
    expect(unpinned.out).toContain('"trust_unpinned"');
    // A base that has history but no policy yet: the change's own policy judges, and can trust nobody.
    const policy = readFileSync(join(fx.repo, "gates.yaml"), "utf8");
    git(fx.repo, "rm", "-q", "gates.yaml");
    git(fx.repo, "commit", "-q", "-m", "before the policy");
    write(fx.repo, "gates.yaml", policy);
    git(fx.repo, "add", "gates.yaml");
    git(fx.repo, "commit", "-q", "-m", "add the policy");
    const adopting = await run("plan", ["--skip-attested", records(), "--base", "HEAD~1"]);
    expect(adopting.out).toContain('"trust_unpinned"');
    expect(adopting.out).not.toContain('"skip"');
    writeFileSync(join(fx.repo, "trust.json"), "{}");
    git(fx.repo, "commit", "-q", "-am", "drop trust");
    const fromBase = await run("plan", ["--skip-attested", records(), "--base", "HEAD~1"]);
    expect((JSON.parse(fromBase.out) as GatesPlan).checks.find((c) => c.check_id === "unit/app")!.decision).toBe("skip");
  });

  // admits: integration: dirty tree, revoked signer, policy age limit and a missing opt-in each run the check under their own slug.
  test("names the reason for each other miss", async () => {
    await sign(POLICY("{ min_tier: tier-b }"));
    expect((await planned())["unit/app"]!.reason).toBe("tier_too_low");
    expect((await planned())["unit/lib"]!.reason).toBe("no_skip_policy");
    write(fx.repo, "stray.txt", "x");
    git(fx.repo, "stash", "push", "-q", "-u");
    write(fx.repo, "trust.json", readFileSync(join(fx.repo, "trust.json"), "utf8"));
    write(fx.repo, "stray.txt", "x");
    write(fx.repo, "gates.yaml", POLICY("{ min_tier: tier-c }"));
    git(fx.repo, "commit", "-q", "-am", "accept tier-c");
    expect((await planned())["unit/app"]!.reason).toBe("dirty_tree");
    rmSync(join(fx.repo, "stray.txt"));
    expect((await planned())["unit/app"]!.decision).toBe("skip");

    const signature = JSON.parse(readFileSync(join(records(), "a.json"), "utf8")).attestations[0];
    const trust = JSON.parse(readFileSync(join(fx.repo, "trust.json"), "utf8"));
    write(fx.repo, "trust.json", JSON.stringify({ ...trust, revoked: [signature.attestation_sha] }));
    git(fx.repo, "commit", "-q", "-am", "revoke");
    expect((await planned())["unit/app"]!.reason).toBe("signer_revoked");

    write(fx.repo, "trust.json", JSON.stringify(trust));
    write(fx.repo, "gates.yaml", POLICY("{ min_tier: tier-c, max_age_seconds: 1 }"));
    git(fx.repo, "commit", "-q", "-am", "short age");
    await Bun.sleep(1100);
    expect((await planned())["unit/app"]!.reason).toBe("expired");

    const tampered = { ...signature, signature: { ...signature.signature, jws: `${signature.signature.jws.slice(0, -4)}AAAA` } };
    writeFileSync(join(records(), "a.json"), JSON.stringify(tampered));
    expect((await planned())["unit/app"]!.reason).toBe("signature_invalid");
  });

  // admits: integration: another runtime version, and a signed failure, must each run the check under their own slug.
  test("a drifted runtime and a signed failure both run", async () => {
    await sign();
    const drifted = join(root, "bin");
    write(drifted, "node", "#!/bin/sh\necho v0.0.1\n");
    spawnSync("chmod", ["+x", join(drifted, "node")]);
    expect((await planned([], { PATH: `${drifted}:${process.env.PATH}` }))["unit/app"]!.reason).toBe("env_digest_mismatch");

    write(fx.repo, "app/test.js", "process.exit(1);\n");
    git(fx.repo, "commit", "-q", "-am", "break");
    const failed = await run("eval", ["--check", "unit/app", "--sign-key", fx.keyPath, "--sign-proof", fx.proofPath, "--out", join(records(), "b.json")]);
    expect(failed.code).toBe(1);
    expect((await planned())["unit/app"]!.reason).toBe("verdict_not_pass");
  });

  // admits: integration: a sampled re-run that fails against a signed pass must fail the run loudly.
  test("audit mismatch exits non-zero with its diagnostic", async () => {
    await sign(POLICY("{ min_tier: tier-c, sample_rerun_rate: 1 }"));
    expect((await planned([], CI))["unit/app"]!).toMatchObject({ reason: "sampled_audit", sampled: true });
    // The check passed when signed and fails now, with identical inputs: what a flaky or forged pass looks like.
    const flaky = join(root, "bin");
    write(flaky, "node", `#!/bin/sh\n[ "$1" = "--version" ] && exec "${Bun.which("node")}" --version\nexit 1\n`);
    spawnSync("chmod", ["+x", join(flaky, "node")]);
    const audited = await run("eval", ["--skip-attested", records()], { ...CI, PATH: `${flaky}:${process.env.PATH}` });
    expect(audited.code).toBe(1);
    expect(audited.err).toContain("gates.attestation_audit_mismatch@1");
    expect(audited.out).toContain("attestation_audit_mismatch");
  });

  // admits: integration: widening what a policy accepts is a policy widening and fails the run that proposes it.
  test("adding accept_attestation fails the monotone check", async () => {
    fx = await buildPlanFixture(root, POLICY("{ no_skip: true }"));
    write(fx.repo, "gates.yaml", POLICY("{ min_tier: tier-c }"));
    git(fx.repo, "commit", "-q", "-am", "widen");
    const result = await cli(["eval", "--policy", "gates.yaml", "--base", "HEAD~1"]);
    expect(result.code).toBe(1);
    expect(result.out).toContain("accept_attestation unit/app");
  });

  // admits: integration: the packed tarball must plan and skip with no account, no install and no repository of ours.
  test("the packed tarball plans from an empty directory", async () => {
    await sign();
    const packed = join(root, "packed");
    mkdirSync(packed);
    expect(spawnSync("npm", ["pack", "--silent", "--pack-destination", packed], { cwd: process.cwd() }).status).toBe(0);
    const [tarball] = [...new Bun.Glob("*.tgz").scanSync(packed)];
    expect(spawnSync("tar", ["-xzf", join(packed, tarball!), "-C", packed]).status).toBe(0);
    const res = spawnSync("node", [join(packed, "package/dist/gates.mjs"), "plan", "--base", "HEAD", "--skip-attested", records(), "--explain"], {
      cwd: fx.repo,
      encoding: "utf8",
      env: { PATH: process.env.PATH!, HOME: join(root, "home") },
    });
    expect(res.status).toBe(0);
    expect(res.stdout).toContain("[SKIP] unit/app");
    expect(res.stdout).toContain("[RUN] unit/lib");
  }, 60_000);
});
