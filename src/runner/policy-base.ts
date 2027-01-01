/**
 * Reads the policy and packs a run is judged by. With a base ref, rules, packs,
 * receipt defaults and signing keys come from that ref, never from the change
 * under review, and the change's own policy is compared with the merge-base. A
 * base that cannot be read refuses the run.
 */

import { existsSync, lstatSync, readFileSync, realpathSync } from "node:fs";
import { isAbsolute, posix, relative, resolve } from "node:path";
import { parseCheckPackYaml, type CheckPackV1 } from "../core/check-pack";
import { GatesError } from "../core/errors";
import { parseGatesPolicyYaml, type GatesPolicyV2 } from "../core/policy";
import { classifyPolicy, governedPaths, packTrustPaths, trustAnchorPaths, type FileState, type PolicyDelta, type PolicySide } from "../core/policy-monotone";
import { getBuiltinPack, loadCheckPack } from "../packs/index";
import { runCommand } from "./exec";

export interface JudgingPolicy {
  readonly policy: GatesPolicyV2;
  readonly packs: ReadonlyArray<CheckPackV1>;
  /** Signing-key files by policy path, as the base ref holds them (`null`: absent there). Unset without a base policy. */
  readonly trustFiles?: ReadonlyMap<string, string | null>;
  /** How the change moves the base policy; empty when it does not. */
  readonly deltas: ReadonlyArray<PolicyDelta>;
}

export interface BaseSource {
  readonly cwd: string;
  readonly baseRef?: string;
  readonly env: Readonly<Record<string, string | undefined>>;
}

export interface PolicySource extends BaseSource {
  readonly policyPath: string;
  readonly headRef?: string;
}

/** Packs named on the command line, by whose copy was read. */
export interface NamedPacks {
  /** The change's own copies, of packs the base ref does not hold. They must not replace a definition from anywhere else. */
  readonly adopted: ReadonlyArray<CheckPackV1>;
  readonly pinned: ReadonlyArray<CheckPackV1>;
  /** The pinned packs' signing-key files, as `JudgingPolicy.trustFiles`. */
  readonly trustFiles: ReadonlyMap<string, string | null>;
}

type ReadFile = (path: string) => FileState;

const unresolved = (detail: string): GatesError =>
  new GatesError("policy_base_unresolved", `${detail}; fetch full history (fetch-depth: 0) and pass a base ref that exists`);

function gitText(source: BaseSource, args: ReadonlyArray<string>, failure: string): string {
  const res = runCommand(["git", ...args], { cwd: source.cwd, env: source.env, timeoutMs: 15_000, raw: true });
  if (res.status !== 0) throw unresolved(failure);
  return res.stdout;
}

function resolveCommit(source: BaseSource, ref: string): string {
  return gitText(source, ["rev-parse", "--verify", "--quiet", "--end-of-options", `${ref}^{commit}`], `Cannot resolve git ref "${ref}"`).trim();
}

const repoPrefix = (source: BaseSource): string => gitText(source, ["rev-parse", "--show-prefix"], "Cannot locate the repository root").trim();

const worktreeReader = (cwd: string): ReadFile => (path) => {
  const stat = lstatSync(resolve(cwd, path), { throwIfNoEntry: false });
  if (stat === undefined) return { kind: "absent" };
  if (stat.isSymbolicLink()) return { kind: "symlink" };
  return { kind: "text", text: readFileSync(resolve(cwd, path), "utf8") };
};

function commitReader(source: BaseSource, sha: string, prefix: string): ReadFile {
  const seen = new Map<string, FileState>();
  const read: ReadFile = (path) => {
    const repoPath = posix.normalize(posix.join(prefix, path));
    const failure = `Cannot read ${path} at ${sha.slice(0, 12)}`;
    const list = (paths: ReadonlyArray<string>): ReadonlyArray<string> =>
      gitText(source, ["ls-tree", "-z", "--full-tree", sha, "--", ...paths], failure).split("\0");
    const entry = list([repoPath])[0]!;
    if (entry === "") {
      // Git lists nothing below a symlinked directory, so a file reached through one only looks absent.
      const parents = repoPath.split("/").slice(0, -1).map((_, i, parts) => parts.slice(0, i + 1).join("/"));
      return { kind: parents.some((dir) => list([dir])[0]!.startsWith("120000 ")) ? "symlink" : "absent" };
    }
    const [mode, type, blob] = entry.split(/[ \t]/);
    if (mode === "120000") return { kind: "symlink" };
    if (type !== "blob") throw unresolved(`${failure}: not a regular file`);
    return { kind: "text", text: gitText(source, ["cat-file", "blob", blob!], failure) };
  };
  return (path) => {
    const state = seen.get(path) ?? read(path);
    seen.set(path, state);
    return state;
  };
}

function textAt(read: ReadFile, path: string, where: string): string {
  const state = read(path);
  if (state.kind !== "text") throw unresolved(`${path} at ${where} is ${state.kind === "absent" ? "missing" : "a symlink"}`);
  return state.text;
}

/** A path relative to the working directory, or `undefined` when it lives outside the repository. */
function insideRepo(source: BaseSource, prefix: string, path: string): string | undefined {
  const abs = resolve(source.cwd, path);
  for (const cwd of [source.cwd, realpathSync(source.cwd)]) {
    const fromCwd = relative(cwd, abs).replaceAll("\\", "/");
    if (!isAbsolute(fromCwd) && !/^\.\.(\/|$)/.test(posix.normalize(posix.join(prefix, fromCwd)))) return fromCwd;
  }
  return undefined;
}

/** The base ref's copies of key files. One outside the repository is not part of the change, so it is left to be read from disk. */
function trustFilesAt(source: BaseSource, prefix: string, read: ReadFile, paths: ReadonlyArray<string>): ReadonlyMap<string, string | null> {
  return new Map(
    paths.flatMap((path): ReadonlyArray<readonly [string, string | null]> => {
      const inRepo = insideRepo(source, prefix, path);
      if (inRepo === undefined) return [];
      const state = read(inRepo);
      return [[path, state.kind === "text" ? state.text : null]];
    }),
  );
}

/** Loads the packs a run names itself. With a base ref, a pack inside the repository comes from there. */
export function loadNamedPacks(refs: ReadonlyArray<string>, source: BaseSource): NamedPacks {
  const { baseRef } = source;
  const fromDisk = (ref: string): CheckPackV1 => loadCheckPack(ref, source.cwd);
  if (baseRef === undefined || baseRef.length === 0 || refs.every((ref) => getBuiltinPack(ref) !== undefined)) {
    return { adopted: [], pinned: refs.map(fromDisk), trustFiles: new Map() };
  }
  const prefix = repoPrefix(source);
  const readTip = commitReader(source, resolveCommit(source, baseRef), prefix);
  const adopted: Array<CheckPackV1> = [];
  const pinned: Array<CheckPackV1> = [];
  for (const ref of refs) {
    const path = getBuiltinPack(ref) === undefined ? insideRepo(source, prefix, ref) : undefined;
    if (path === undefined) pinned.push(fromDisk(ref));
    else if (readTip(path).kind === "absent") adopted.push(fromDisk(ref));
    else pinned.push(parseCheckPackYaml(textAt(readTip, path, baseRef)));
  }
  return { adopted, pinned, trustFiles: trustFilesAt(source, prefix, readTip, packTrustPaths(pinned)) };
}

function loadHead(source: PolicySource): { readonly policy: GatesPolicyV2; readonly packs: ReadonlyArray<CheckPackV1> } {
  const abs = resolve(source.cwd, source.policyPath);
  if (!existsSync(abs)) throw new GatesError("policy_not_found", `Policy file not found: ${abs}`);
  const policy = parseGatesPolicyYaml(readFileSync(abs, "utf8"));
  return { policy, packs: policy.packs.map((ref) => loadCheckPack(ref, source.cwd)) };
}

export function loadJudgingPolicy(source: PolicySource): JudgingPolicy {
  const local = (): JudgingPolicy => ({ ...loadHead(source), deltas: [] });
  if (source.baseRef === undefined || source.baseRef.length === 0) return local();

  const tip = resolveCommit(source, source.baseRef);
  const target = source.headRef === undefined ? "HEAD" : resolveCommit(source, source.headRef);
  const prefix = repoPrefix(source);
  const readTip = commitReader(source, tip, prefix);
  const trustFilesOf = (side: Omit<PolicySide, "files">): ReadonlyMap<string, string | null> =>
    trustFilesAt(source, prefix, readTip, trustAnchorPaths(side.policy, side.packs));

  const policyPath = insideRepo(source, prefix, source.policyPath);
  // A policy kept outside the repository is not part of the change, but a key file it names inside the repository can be.
  if (policyPath === undefined) {
    const own = local();
    return { ...own, trustFiles: trustFilesOf(own) };
  }

  const sideAt = (read: ReadFile, where: string): Omit<PolicySide, "files"> => {
    const policy = parseGatesPolicyYaml(textAt(read, policyPath, where));
    return { policy, packs: policy.packs.map((ref) => getBuiltinPack(ref) ?? parseCheckPackYaml(textAt(read, ref, where))) };
  };
  const filesAt = (read: ReadFile, paths: ReadonlyArray<string>): ReadonlyMap<string, FileState> =>
    new Map(paths.filter((path) => !isAbsolute(path)).map((path) => [path, read(path)]));

  if (readTip(policyPath).kind === "absent") return local();
  const bar = sideAt(readTip, source.baseRef);
  const trustFiles = trustFilesOf(bar);

  const fork = gitText(source, ["merge-base", tip, target], `No merge-base between ${source.baseRef} and ${source.headRef ?? "HEAD"}`).trim();
  const readFork = fork === tip ? readTip : commitReader(source, fork, prefix);
  if (readFork(policyPath).kind === "absent") return { ...bar, trustFiles, deltas: [] };
  const before = sideAt(readFork, "the merge-base");

  const readHead = source.headRef === undefined ? worktreeReader(source.cwd) : commitReader(source, target, prefix);
  if (readHead(policyPath).kind === "symlink") {
    const detail = "is now a symlink, whose target is not compared";
    return { ...bar, trustFiles, deltas: [{ subject: source.policyPath, field: "file", verdict: "wider", detail }] };
  }
  const after = source.headRef === undefined ? loadHead(source) : sideAt(readHead, source.headRef);
  const paths = [...new Set([...governedPaths(before.policy, before.packs), ...governedPaths(after.policy, after.packs)])];
  const deltas = classifyPolicy({ ...before, files: filesAt(readFork, paths) }, { ...after, files: filesAt(readHead, paths) });
  return { ...bar, trustFiles, deltas };
}
