/** Reads a check's inputs and environment from a git checkout. */

import { spawnSync } from "node:child_process";
import { lstatSync, readFileSync, readlinkSync } from "node:fs";
import { join } from "node:path";
import { computeEnvDigest, computeInputsSha, type InputFile } from "../../src/core/attestation-inputs";
import { matchesGlobList } from "../../src/core/glob";

export interface CheckTarget {
  readonly check_id: string;
  readonly pack: string;
  readonly command: ReadonlyArray<string>;
  /** A workspace directory; the packages it depends on, directly or not, are inputs too. */
  readonly workspace_package?: string;
  readonly paths?: ReadonlyArray<string>;
  readonly runtimes: ReadonlyArray<string>;
  readonly env_allowlist: ReadonlyArray<string>;
}

export interface CheckAddress {
  readonly subject_sha: string;
  readonly inputs_sha: string;
  readonly env_digest: string;
  readonly files: ReadonlyArray<InputFile>;
}

interface TreeEntry extends InputFile {
  readonly mode: string;
}

function run(cwd: string, argv: ReadonlyArray<string>, input?: string): string {
  const [cmd, ...args] = argv;
  const res = spawnSync(cmd!, args, { cwd, encoding: "utf8", maxBuffer: 1 << 28, ...(input !== undefined ? { input } : {}) });
  if (res.status !== 0) throw new Error(`${argv.join(" ")}: ${res.stderr || res.error?.message}`);
  return res.stdout;
}

const git = (cwd: string, ...args: ReadonlyArray<string>): string => run(cwd, ["git", ...args]);

function headTree(cwd: string): ReadonlyArray<TreeEntry> {
  return git(cwd, "ls-tree", "-r", "-z", "--full-tree", "HEAD")
    .split("\0")
    .filter(Boolean)
    .map((row) => {
      const [meta, path] = row.split("\t") as [string, string];
      const [mode, , blob_sha] = meta.split(" ") as [string, string, string];
      return { mode, path, blob_sha };
    });
}

/**
 * Why the working files cannot be trusted to equal `HEAD`, or `null` when they do.
 *
 * `git status` alone is not enough. It reads index flags, local excludes and cached timestamps,
 * all of which the process that edited the tree can set. This hashes the files themselves.
 */
export function unsealedReason(cwd: string): string | null {
  const status = git(cwd, "-c", "core.fsmonitor=false", "status", "--porcelain", "--untracked-files=all", "--ignore-submodules=none");
  if (status !== "") return "git status is not clean";
  // Only committed .gitignore files count, so an entry in .git/info/exclude cannot hide a file.
  if (git(cwd, "ls-files", "--others", "--exclude-per-directory=.gitignore") !== "") return "untracked file hidden by a local exclude";
  const files: Array<TreeEntry> = [];
  for (const entry of headTree(cwd)) {
    const full = join(cwd, entry.path);
    const st = lstatSync(full, { throwIfNoEntry: false });
    if (entry.mode === "120000") {
      if (!st?.isSymbolicLink() || run(cwd, ["git", "hash-object", "--stdin"], readlinkSync(full)).trim() !== entry.blob_sha) {
        return `${entry.path} differs from HEAD`;
      }
    } else if (entry.mode === "100644" || entry.mode === "100755") {
      if (!st?.isFile() || ((st.mode & 0o100) !== 0) !== (entry.mode === "100755")) return `${entry.path} differs from HEAD`;
      if (entry.path.includes("\n")) return "a path contains a newline";
      files.push(entry);
    } else {
      return `${entry.path} is a submodule`;
    }
  }
  const hashes = run(cwd, ["git", "hash-object", "--no-filters", "--stdin-paths"], files.map((f) => `${f.path}\n`).join("")).split("\n");
  const changed = files.find((file, i) => hashes[i] !== file.blob_sha);
  return changed === undefined ? null : `${changed.path} differs from HEAD`;
}

/** The directory of a workspace package and of every workspace package it depends on. */
function workspaceClosure(cwd: string, tree: ReadonlyArray<TreeEntry>, start: string): ReadonlyArray<string> {
  const readJson = (path: string): Record<string, unknown> => JSON.parse(readFileSync(join(cwd, path), "utf8")) as Record<string, unknown>;
  const patterns = (readJson("package.json").workspaces as ReadonlyArray<string>).map((w) => `${w}/package.json`);
  const packages = tree
    .filter((e) => matchesGlobList(patterns, e.path))
    .map((e) => ({ dir: e.path.slice(0, -"/package.json".length), json: readJson(e.path) }));
  const queue = packages.filter((p) => p.dir === start);
  if (queue.length === 0) throw new Error(`${start} is not a workspace package`);
  const seen = new Set(queue);
  for (const pkg of seen) {
    const deps = ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"].flatMap((k) => Object.keys(pkg.json[k] ?? {}));
    for (const dep of packages) if (deps.includes(dep.json.name as string)) seen.add(dep);
  }
  return [...seen].map((p) => p.dir);
}

function runtimeVersion(cwd: string, name: string): string {
  return run(cwd, [name, "--version"]).trim().replace(/^v/, "");
}

export async function addressCheck(cwd: string, target: CheckTarget): Promise<CheckAddress> {
  const tree = headTree(cwd);
  const patterns = [
    ...(target.paths ?? []),
    ...(target.workspace_package !== undefined
      ? ["package.json", "bun.lock", ...workspaceClosure(cwd, tree, target.workspace_package).map((dir) => `${dir}/**`)]
      : []),
  ];
  const files = tree.filter((e) => matchesGlobList(patterns, e.path)).map(({ path, blob_sha }) => ({ path, blob_sha }));
  return {
    subject_sha: git(cwd, "rev-parse", "HEAD").trim(),
    inputs_sha: await computeInputsSha({ check: { ...target }, files }),
    env_digest: await computeEnvDigest({
      os_arch: `${process.platform}-${process.arch}`,
      runtimes: Object.fromEntries(target.runtimes.map((name) => [name, runtimeVersion(cwd, name)])),
      env: Object.fromEntries(target.env_allowlist.map((name) => [name, process.env[name] ?? null])),
    }),
    files,
  };
}
