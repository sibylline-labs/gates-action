/**
 * Reads a checkout only when its files are exactly those of `HEAD`.
 *
 * `git status` is not enough. It trusts index flags, local excludes and cached timestamps, all of
 * which the process that edited the tree can set, so this hashes the files themselves.
 */

import { lstatSync, readdirSync, readlinkSync, realpathSync } from "node:fs";
import { devNull } from "node:os";
import { join } from "node:path";
import type { InputFile } from "../core/attestation-inputs";
import { runCommand } from "./exec";

export interface SealedTree {
  readonly subject_sha: string;
  /** Every tracked file and symbolic link. */
  readonly files: ReadonlyArray<InputFile>;
}
export type SealedTreeResult = { readonly ok: true; readonly tree: SealedTree } | { readonly ok: false; readonly reason: string };

const GIT_TIMEOUT_MS = 120_000;
const GIT_MAX_BUFFER = 256 * 1024 * 1024;

class Unsealed extends Error {}

function gitEnv(env: Readonly<Record<string, string | undefined>>): Record<string, string | undefined> {
  // A GIT_* variable can point git at another index, directory or object store.
  const clean = Object.fromEntries(Object.entries(env).filter(([name]) => !name.startsWith("GIT_")));
  return { ...clean, GIT_NO_REPLACE_OBJECTS: "1", GIT_OPTIONAL_LOCKS: "0", LC_ALL: "C" };
}

/** Throws `Unsealed` with the first difference found between the checkout and `HEAD`. */
function read(cwd: string, env: Readonly<Record<string, string | undefined>>): SealedTree {
  const git = (args: ReadonlyArray<string>, input?: string, allowed: ReadonlyArray<number> = [0]): string => {
    const res = runCommand(["git", "-c", "core.fsmonitor=false", ...args], {
      cwd,
      env: gitEnv(env),
      timeoutMs: GIT_TIMEOUT_MS,
      maxBuffer: GIT_MAX_BUFFER,
      raw: true,
      ...(input !== undefined ? { input } : {}),
    });
    if (!allowed.includes(res.status)) throw new Unsealed(`git ${args.find((arg) => /^[a-z]+-?[a-z]+$/.test(arg))} failed`);
    return res.stdout;
  };
  const list = (out: string): ReadonlyArray<string> => out.split("\0").filter(Boolean);

  // Git resolves a subdirectory, or a configured core.worktree, to some other root than the one read here.
  if (realpathSync(git(["rev-parse", "--show-toplevel"]).replace(/\r?\n$/, "")) !== realpathSync(cwd)) {
    throw new Unsealed("the working directory is not the repository root");
  }
  const subject_sha = git(["rev-parse", "--verify", "HEAD^{commit}"]).trim();
  const files = list(git(["ls-tree", "-r", "-z", "--full-tree", subject_sha])).map((row): InputFile => {
    const tab = row.indexOf("\t");
    const [mode, , blob_sha] = row.slice(0, tab).split(" ") as [string, string, string];
    return { mode, path: row.slice(tab + 1), blob_sha };
  });

  if (git(["status", "--porcelain", "--untracked-files=all", "--ignore-submodules=none"]) !== "") throw new Unsealed("git status is not clean");
  const tracked = new Set(files.map((f) => f.path));
  // macOS finds a file by either Unicode form of its name, and git records the composed one.
  const known = (path: string): boolean => tracked.has(path) || (process.platform === "darwin" && tracked.has(path.normalize("NFC")));
  const extra = walk(cwd).filter((path) => !known(path));
  const ignored = new Set<string>();
  if (extra.length > 0) {
    // Local config could otherwise apply a tracked rule where HEAD does not: a file named as the global excludes, or looser case.
    const strict = ["-c", `core.excludesFile=${devNull}`, "-c", "core.ignoreCase=false"];
    const fields = git([...strict, "check-ignore", "-v", "-z", "--no-index", "--stdin"], extra.map((path) => `${path}\0`).join(""), [0, 1]).split("\0");
    for (let i = 0; i + 3 < fields.length; i += 4) {
      const [source, , pattern, path] = fields.slice(i, i + 4) as [string, string, string, string];
      // An ignore rule counts only when HEAD holds it. Anything else could have been written to hide a file.
      if (/(?:^|\/)\.gitignore$/.test(source) && tracked.has(source) && !pattern.startsWith("!")) ignored.add(path);
    }
  }
  const hidden = extra.find((path) => !ignored.has(path));
  if (hidden !== undefined) throw new Unsealed(`${hidden} is neither tracked nor ignored by a tracked .gitignore`);

  const regular: Array<InputFile> = [];
  for (const file of files) {
    const full = join(cwd, file.path);
    const st = lstatSync(full, { throwIfNoEntry: false });
    const differs = new Unsealed(`${file.path} differs from HEAD`);
    if (file.mode === "120000") {
      if (!st?.isSymbolicLink() || git(["hash-object", "--stdin"], readlinkSync(full)).trim() !== file.blob_sha) throw differs;
    } else if (file.mode === "100644" || file.mode === "100755") {
      if (!st?.isFile() || (process.platform !== "win32" && ((st.mode & 0o100) !== 0) !== (file.mode === "100755"))) throw differs;
      if (/[\r\n]/.test(file.path)) throw new Unsealed("a path contains a line break");
      regular.push(file);
    } else {
      throw new Unsealed(`${file.path} is a submodule`);
    }
  }
  // Without `./`, git would unquote a path that starts with a quotation mark.
  const hashes = git(["hash-object", "--no-filters", "--stdin-paths"], regular.map((f) => `./${f.path}\n`).join("")).split("\n");
  const changed = regular.find((file, i) => hashes[i] !== file.blob_sha);
  if (changed !== undefined) throw new Unsealed(`${changed.path} differs from HEAD`);
  return { subject_sha, files };
}

/** Every file on disk but git's own. Git's listing leaves out what sits in a nested `.git` directory. */
function walk(root: string): ReadonlyArray<string> {
  const found: Array<string> = [];
  const pending = [""];
  for (let dir = pending.pop(); dir !== undefined; dir = pending.pop()) {
    for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
      const path = `${dir}${entry.name}`;
      if (path === ".git") continue;
      if (entry.isDirectory()) pending.push(`${path}/`);
      else found.push(path);
    }
  }
  return found;
}

export function readSealedTree(cwd: string, env: Readonly<Record<string, string | undefined>> = process.env): SealedTreeResult {
  try {
    return { ok: true, tree: read(cwd, env) };
  } catch (error) {
    return { ok: false, reason: error instanceof Unsealed ? error.message : "the working tree could not be read" };
  }
}
