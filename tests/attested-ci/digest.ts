/**
 * Prints one real check's digests on this host, at a pinned commit and after three kinds of new
 * commit. Run it on two hosts and compare. `bun tests/attested-ci/digest.ts <checkout> [commit]`
 */

import { spawnSync } from "node:child_process";
import { appendFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addressCheck, type CheckTarget, unsealedReason } from "./git-inputs";

/** A public workspace package with a lockfile, at a commit both hosts can read. */
export const PARITY_COMMIT = "3c2433f51857d86025d5b6618751831245daefd3";
export const PARITY_TARGET: CheckTarget = {
  check_id: "unit/gates-contract",
  pack: "parity-probe@1",
  command: ["bun", "test", "packages/gates-contract"],
  workspace_package: "packages/gates-contract",
  runtimes: ["bun"],
  env_allowlist: ["TZ", "NODE_ENV"],
};

export function sh(cwd: string, ...argv: ReadonlyArray<string>): string {
  const res = spawnSync(argv[0]!, argv.slice(1), { cwd, encoding: "utf8", maxBuffer: 1 << 28 });
  if (res.status !== 0) throw new Error(`${argv.join(" ")}: ${res.stderr}`);
  return res.stdout.trim();
}

export function commitAll(cwd: string, message: string): void {
  sh(cwd, "git", "add", "--all", "--", ".");
  sh(cwd, "git", "-c", "user.name=probe", "-c", "user.email=probe@example.com", "commit", "-q", "--allow-empty", "--no-verify", "-m", message);
}

if (import.meta.main) {
  const work = mkdtempSync(join(tmpdir(), "parity-"));
  try {
    const repo = join(work, "repo");
    sh(process.cwd(), "git", "clone", "-q", "--no-hardlinks", process.argv[2]!, repo);
    sh(repo, "git", "checkout", "-q", "--detach", process.argv[3] ?? PARITY_COMMIT);
    const show = async (label: string): Promise<void> => {
      const { files, ...digests } = await addressCheck(repo, PARITY_TARGET);
      console.log(JSON.stringify({ label, ...digests, files: files.length, sealed: unsealedReason(repo) === null }));
    };
    console.log(JSON.stringify({ host: `${process.platform}-${process.arch}`, kernel: sh(repo, "uname", "-r"), bun: sh(repo, "bun", "--version") }));
    await show("pinned");
    commitAll(repo, "same tree, new commit");
    await show("no-op rebase");
    appendFileSync(join(repo, "README.md"), "\n");
    commitAll(repo, "unrelated file");
    await show("unrelated edit");
    appendFileSync(join(repo, "packages/gates-contract/package.json"), "\n");
    commitAll(repo, "one byte in an input");
    await show("one-byte input edit");
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}
