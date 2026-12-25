/**
 * Reads the policy a run is judged by. With a base ref, rules, packs, receipt
 * defaults and signing keys come from that ref, never from the change under
 * review, and the change's own copies are compared with the merge-base. A base
 * that cannot be read refuses the run.
 */

import { existsSync, lstatSync, readFileSync, realpathSync } from "node:fs";
import { isAbsolute, posix, relative, resolve } from "node:path";
import { parseCheckPackYaml, type CheckPackV1 } from "../core/check-pack";
import { GatesError } from "../core/errors";
import { parseGatesPolicyYaml, type GatesPolicyV2 } from "../core/policy";
import { classifyPolicy, governedPaths, trustAnchorPaths, type FileState, type PolicyDelta, type PolicySide } from "../core/policy-monotone";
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

export interface PolicySource {
  readonly cwd: string;
  readonly policyPath: string;
  readonly baseRef?: string;
  readonly headRef?: string;
  readonly env: Readonly<Record<string, string | undefined>>;
}

type ReadFile = (path: string) => FileState;

const unresolved = (detail: string): GatesError =>
  new GatesError("policy_base_unresolved", `${detail}; fetch full history (fetch-depth: 0) and pass a base ref that exists`);

function gitText(source: PolicySource, args: ReadonlyArray<string>, failure: string): string {
  const res = runCommand(["git", ...args], { cwd: source.cwd, env: source.env, timeoutMs: 15_000, raw: true });
  if (res.status !== 0) throw unresolved(failure);
  return res.stdout;
}

function resolveCommit(source: PolicySource, ref: string): string {
  return gitText(source, ["rev-parse", "--verify", "--quiet", "--end-of-options", `${ref}^{commit}`], `Cannot resolve git ref "${ref}"`).trim();
}

const worktreeReader = (cwd: string): ReadFile => (path) => {
  const stat = lstatSync(resolve(cwd, path), { throwIfNoEntry: false });
  if (stat === undefined) return { kind: "absent" };
  if (stat.isSymbolicLink()) return { kind: "symlink" };
  return { kind: "text", text: readFileSync(resolve(cwd, path), "utf8") };
};

function commitReader(source: PolicySource, sha: string, prefix: string): ReadFile {
  const seen = new Map<string, FileState>();
  const read: ReadFile = (path) => {
    const repoPath = posix.normalize(posix.join(prefix, path));
    const failure = `Cannot read ${path} at ${sha.slice(0, 12)}`;
    const entry = gitText(source, ["ls-tree", "-z", "--full-tree", sha, "--", repoPath], failure).split("\0")[0]!;
    if (entry === "") return { kind: "absent" };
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
function insideRepo(source: PolicySource, prefix: string, path: string): string | undefined {
  const abs = resolve(source.cwd, path);
  for (const cwd of [source.cwd, realpathSync(source.cwd)]) {
    const fromCwd = relative(cwd, abs).replaceAll("\\", "/");
    if (!isAbsolute(fromCwd) && !/^\.\.(\/|$)/.test(posix.normalize(posix.join(prefix, fromCwd)))) return fromCwd;
  }
  return undefined;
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
  const prefix = gitText(source, ["rev-parse", "--show-prefix"], "Cannot locate the repository root").trim();
  const readTip = commitReader(source, tip, prefix);
  // A key file outside the repository is not part of the change, so it has no base copy and is read from disk.
  const trustFilesOf = (side: Omit<PolicySide, "files">): ReadonlyMap<string, string | null> =>
    new Map(
      trustAnchorPaths(side.policy, side.packs).flatMap((path): ReadonlyArray<readonly [string, string | null]> => {
        const inRepo = insideRepo(source, prefix, path);
        if (inRepo === undefined) return [];
        const state = readTip(inRepo);
        return [[path, state.kind === "text" ? state.text : null]];
      }),
    );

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
