import { afterEach, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { appendFileSync, chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { GateAttestationV3 } from "../../src/core/attestation-v3";
import { base64UrlEncode, canonicalJson, utf8Encode } from "../../src/core/canonical";
import type { ShellCheckDefinition } from "../../src/core/check-pack";
import { attestCheck } from "../../src/runner/attest-check";
import { addressCheck } from "../../src/runner/check-address";
import { FakeAttestationStore, FakeOidcProvider } from "./fakes";
import { evalSkipAttested } from "./prototype";

const NOW = 1_800_000_000;
const PACK = "fixture@1";
const TARGET: ShellCheckDefinition = {
  id: "unit/app",
  kind: "shell",
  command: ["sh", "-c", 'echo run >> "$RUN_LOG" && grep -q "value = 1" packages/base/index.js'],
  inputs: { workspace_package: "packages/app", env_profile: { runtime: ["bun"], env_allowlist: ["RUN_LOG"] } },
};

let root: string;
let repo: string;
let provider: FakeOidcProvider;

function git(...args: string[]): string {
  const res = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { cwd: repo, encoding: "utf8" });
  if (res.status !== 0) throw new Error(res.stderr);
  return res.stdout.trim();
}

function write(path: string, text: string): void {
  mkdirSync(dirname(join(repo, path)), { recursive: true });
  writeFileSync(join(repo, path), text);
}

function commit(message: string): void {
  git("add", "--all", "--", ".");
  git("commit", "-q", "-m", message);
}

const runs = (): number => (existsSync(process.env.RUN_LOG!) ? readFileSync(process.env.RUN_LOG!, "utf8").split("\n").length - 1 : 0);

const sign = (check = TARGET, from = provider): Promise<GateAttestationV3> =>
  attestCheck({ cwd: repo, pack: PACK, check, actor: "ci", now: () => NOW, signer: () => from.signer(NOW, { sha: git("rev-parse", "HEAD") }) });

const evaluate = (records: ReadonlyArray<unknown>, now = NOW + 60, trust = provider.trust()) => evalSkipAttested(repo, PACK, TARGET, records, trust, now);

beforeAll(async () => {
  provider = await FakeOidcProvider.create();
});

beforeEach(() => {
  const scratch = join(process.cwd(), ".scratch");
  mkdirSync(scratch, { recursive: true });
  root = mkdtempSync(join(scratch, "attested-ci-"));
  repo = join(root, "repo");
  mkdirSync(repo);
  process.env.RUN_LOG = join(root, "runs.log");
  git("init", "-q");
  const pkg = (name: string, deps: Record<string, string> = {}) => JSON.stringify({ name, dependencies: deps });
  write("package.json", JSON.stringify({ workspaces: ["packages/*"] }));
  write("bun.lock", "{}\n");
  write("packages/app/package.json", pkg("app", { lib: "workspace:*" }));
  write("packages/lib/package.json", pkg("lib", { base: "workspace:*" }));
  write("packages/base/package.json", pkg("base"));
  write("packages/base/index.js", "export const value = 1;\n");
  write("packages/other/package.json", pkg("other"));
  commit("fixture");
});

afterEach(() => {
  delete process.env.RUN_LOG;
  rmSync(root, { recursive: true, force: true });
});

describe("attested-ci/walking-skeleton", () => {
  // admits: integration: a signed pass must let the unchanged check skip, also from a new commit that touches only other packages.
  test("skips an unchanged check, and still skips it after an unrelated commit", async () => {
    const record = await sign();
    expect(runs()).toBe(1);
    const skip = { action: "skip", because: record.subject_sha, verdict: "pass" } as const;
    expect(await evaluate([record])).toEqual(skip);

    write("packages/other/index.js", "// unrelated\n");
    commit("unrelated");
    expect(await evaluate([record])).toEqual(skip);
    expect(runs()).toBe(1);

    const store = new FakeAttestationStore();
    store.put(record);
    expect(store.lookup({ check_id: TARGET.id, ...(await addressCheck(repo, TARGET)) })).toEqual(record);
  });

  // admits: integration: a one-byte edit two packages away must reach inputs_sha through the workspace graph and run the check.
  test("runs the check again after a one-byte edit to a transitive dependency", async () => {
    const record = await sign();
    write("packages/base/index.js", "export const value = 2;\n");
    commit("one byte");
    expect(await evaluate([record])).toEqual({ action: "run", because: "inputs_sha_mismatch", verdict: "fail" });
    expect(runs()).toBe(2);
  });

  // admits: integration: each forgery reaches the real ES256 verifier, and none may skip.
  test("runs the check when the record or its signature is altered, untrusted or expired", async () => {
    const record = await sign();
    const [header, payload, sig] = record.signature.jws.split(".") as [string, string, string];
    const flipped = `${sig[0] === "A" ? "B" : "A"}${sig.slice(1)}`;
    const withJws = (jws: string) => ({ ...record, signature: { ...record.signature, jws } });
    const claims = JSON.parse(atob(payload.replaceAll("-", "+").replaceAll("_", "/"))) as Record<string, unknown>;
    const upgraded = base64UrlEncode(utf8Encode(canonicalJson({ ...claims, runner_class: "tier-a:hermetic-sandbox" })));
    const stranger = await sign(TARGET, await FakeOidcProvider.create());
    const { signature: _signature, ...unsigned } = record;

    const refused = { action: "run", because: "signature_invalid", verdict: "pass" } as const;
    expect(await evaluate([withJws(`${header}.${payload}.${flipped}`)])).toEqual(refused);
    expect(await evaluate([withJws(`${header}.${upgraded}.${sig}`)])).toEqual(refused);
    expect(await evaluate([{ ...record, expires_at: "2099-01-01T00:00:00Z" }])).toEqual(refused);
    expect(await evaluate([unsigned])).toEqual({ ...refused, because: "attestation_invalid" });
    expect(await evaluate([{ ...record, schema: "gate-attestation@2" }])).toEqual({ ...refused, because: "attestation_invalid" });
    expect(await evaluate([stranger])).toEqual({ ...refused, because: "signature_invalid" });
    expect(await evaluate([record], NOW + 60, {})).toEqual({ ...refused, because: "signer_untrusted" });
    expect(await evaluate([record], NOW + 7 * 86_400)).toEqual({ ...refused, because: "expired" });
    expect(await evaluate([])).toEqual({ ...refused, because: "not_attested" });
    expect(runs()).toBe(11);
  });

  const base = "packages/base/index.js";
  const hiddenEdits: ReadonlyArray<readonly [string, () => void]> = [
    ["a plain edit", () => appendFileSync(join(repo, base), "// edit\n")],
    ["an untracked file", () => write("packages/base/extra.js", "")],
    ["untracked files switched off in git config", () => (git("config", "status.showUntrackedFiles", "no"), write("packages/base/extra.js", ""))],
    ["a file listed in .git/info/exclude", () => (appendFileSync(join(repo, ".git/info/exclude"), "extra.js\n"), write("packages/base/extra.js", ""))],
    ["a file hidden by an untracked .gitignore that also hides itself", () => (write("packages/base/.gitignore", "*\n"), write("packages/base/extra.js", ""))],
    ["a file hidden by an ignore file in other letters", () => (write("packages/base/.GITIGNORE", "*\n"), write("packages/base/extra.js", ""))],
    ["a tracked ignore file named as the global excludes", () => {
      write("packages/other/.gitignore", "*.js\n");
      commit("ignore elsewhere");
      git("config", "core.excludesFile", "packages/other/.gitignore"); // relative, so git reports the tracked path
      write("packages/base/extra.js", "");
    }],
    ["a rule that matches only when git ignores case", () => {
      write(".gitignore", "*.JS\n");
      git("add", "-f", "--", ".gitignore");
      git("commit", "-q", "-m", "ignore");
      git("config", "core.ignoreCase", "true");
      write("packages/base/extra.js", "");
    }],
    ["a file in a nested .git directory", () => write("packages/base/.git/extra.js", "")],
    ["a file in a nested .git directory of a new directory", () => write("packages/new/.git/extra.js", "")],
    ["a commit replaced by git replace", () => {
      const [head, tree] = [git("rev-parse", "HEAD"), git("write-tree")];
      write(base, "export const value = 2;\n");
      git("add", base);
      const fake = git("commit-tree", "-m", "fake", git("write-tree"));
      git("replace", head, fake);
      expect(tree).not.toBe(git("rev-parse", `${fake}^{tree}`));
    }],
    ["an edit under assume-unchanged", () => (git("update-index", "--assume-unchanged", base), appendFileSync(join(repo, base), "// edit\n"))],
    ["an edit under skip-worktree", () => (git("update-index", "--skip-worktree", base), appendFileSync(join(repo, base), "// edit\n"))],
    ["a mode change with core.fileMode off", () => (git("config", "core.fileMode", "false"), chmodSync(join(repo, base), 0o755))],
    [
      "a same-size edit with its timestamp restored",
      () => {
        git("config", "core.trustctime", "false");
        const file = join(repo, base);
        const old = new Date(1_700_000_000_000);
        utimesSync(file, old, old);
        git("update-index", "--refresh");
        const { atime, mtime } = statSync(file);
        writeFileSync(file, "export const value = 1 \n");
        utimesSync(file, atime, mtime);
      },
    ],
  ];

  // admits: integration: real git hides several of these edits from `git status`, so only a run against git shows they are caught.
  test.each(hiddenEdits)("refuses to sign or skip over %s", async (_name, edit) => {
    const record = await sign();
    edit();
    await expect(sign()).rejects.toMatchObject({ code: "dirty_tree" });
    expect(await evaluate([record])).toMatchObject({ action: "run", because: "dirty_tree" });
  });

  // admits: integration: a check that writes into the tree has not tested HEAD, which only running it reveals.
  test("refuses to sign a check that edits the tree, and never skips on a failing record", async () => {
    const dirtying: ShellCheckDefinition = { ...TARGET, command: ["sh", "-c", "echo x > packages/base/extra.js"] };
    await expect(sign(dirtying)).rejects.toMatchObject({ code: "dirty_tree" });
    rmSync(join(repo, "packages/base/extra.js"));

    write(base, "export const value = 2;\n");
    commit("break");
    const failing = await sign();
    expect(failing.verdict).toBe("fail");
    expect(await evaluate([failing])).toEqual({ action: "run", because: "verdict_not_pass", verdict: "fail" });
  });

  // admits: integration: an ignored directory such as node_modules may carry its own .gitignore; refusing it would refuse every installed repository.
  test("signs when a tracked rule already ignores the untracked files", async () => {
    write(".gitignore", "node_modules/\nlogs/*\n");
    commit("ignore");
    write("node_modules/m/.gitignore", "*\n");
    write("node_modules/m/.git/HEAD", "x\n");
    write("logs/run.txt", "x\n");
    write("caf\u00e9.txt", "x\n");
    commit("composed name");
    if (process.platform === "darwin") renameSync(join(repo, "caf\u00e9.txt"), join(repo, "cafe\u0301.txt"));
    expect((await sign()).verdict).toBe("pass");
  });

  // admits: integration: a variable the digest does not name must not reach the check, or it could change a result unseen.
  test("hides undeclared variables from the attested run", async () => {
    process.env.UNDECLARED = "1";
    try {
      const check: ShellCheckDefinition = { ...TARGET, command: ["sh", "-c", 'test -z "$UNDECLARED" && test "$LC_ALL" = C.UTF-8'] };
      expect((await sign(check)).verdict).toBe("pass");
    } finally {
      delete process.env.UNDECLARED;
    }
  });
});
