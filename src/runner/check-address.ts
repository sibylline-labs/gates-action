/** Computes the content address of a `shell` check: which files, runtimes and variables it sees. */

import { readFileSync, readlinkSync } from "node:fs";
import { join, posix } from "node:path";
import { computeEnvDigest, computeInputsSha, type InputFile } from "../core/attestation-inputs";
import { SIGNING_ENV_RE } from "../core/check-inputs";
import type { ShellCheckDefinition } from "../core/check-pack";
import { GatesError } from "../core/errors";
import { matchesGlobList } from "../core/glob";
import { runCommand } from "./exec";
import { readSealedTree } from "./sealed-tree";
import { workspaceInputs } from "./workspace-closure";

export interface CheckAddress {
  readonly subject_sha: string;
  readonly inputs_sha: string;
  readonly env_digest: string;
  readonly files: ReadonlyArray<InputFile>;
}

type Env = Readonly<Record<string, string | undefined>>;

const unresolved = (detail: string): GatesError => new GatesError("inputs_unresolved", detail);
const VERSION_RE = /(?:^|[^0-9A-Za-z.])v?([0-9]+(?:\.[0-9A-Za-z+-]+)+)/;

/** Every variable an addressed run may see beyond the fixed ones. */
function allowedNames(check: ShellCheckDefinition): ReadonlyArray<string> {
  const names = [...new Set([...(check.env_allowlist ?? []), ...(check.inputs?.env_profile.env_allowlist ?? [])])];
  // A definition built in code has not been through the pack parser.
  if (names.some((name) => SIGNING_ENV_RE.test(name))) throw unresolved(`${check.id} would pass the signing token to the check`);
  return names;
}

/**
 * The definition and environment to run an addressed check with. A variable outside the digest would
 * change results unseen, so only PATH, HOME and the declared names pass; the locale falls to its default.
 */
export function addressedRun(check: ShellCheckDefinition, env: Env): { readonly check: ShellCheckDefinition; readonly env: Env } {
  const names = allowedNames(check);
  const kept = ["PATH", "HOME", "SYSTEMROOT", ...names].map((name) => [name, env[name]] as const);
  return { check: { ...check, env_allowlist: names }, env: Object.fromEntries(kept) };
}

function runtimeVersion(cwd: string, env: Env, name: string): string {
  const res = runCommand([name, "--version"], { cwd, env: { ...env }, timeoutMs: 30_000 });
  const version = res.status === 0 ? VERSION_RE.exec(res.stdout.split("\n")[0] ?? "")?.[1] : undefined;
  if (version === undefined) throw unresolved(`${name} --version did not print an exact version`);
  return version;
}

/** A link's blob is only its target's path. The files behind it must be inputs themselves. */
function refuseOutsideLinks(cwd: string, selected: ReadonlyArray<InputFile>, tracked: ReadonlyArray<InputFile>): void {
  const paths = new Set(selected.map((f) => f.path));
  for (const link of selected.filter((f) => f.mode === "120000")) {
    const to = readlinkSync(join(cwd, link.path));
    const target = posix.join(posix.dirname(link.path), to).replace(/\/$/, "");
    const behind = posix.isAbsolute(to) ? [] : tracked.filter((f) => f.path === target || f.path.startsWith(`${target}/`));
    if (behind.length === 0 || behind.some((f) => !paths.has(f.path))) throw unresolved(`${link.path} links to files that are not inputs`);
  }
}

function selectInputs(cwd: string, check: ShellCheckDefinition, tracked: ReadonlyArray<InputFile>): ReadonlyArray<InputFile> {
  const { inputs } = check;
  if (inputs === undefined) throw unresolved(`${check.id} declares no inputs`);
  const chosen = new Set<string>();
  if (inputs.workspace_package !== undefined) {
    const read = (path: string): string => readFileSync(join(cwd, path), "utf8");
    for (const path of workspaceInputs(tracked.map((f) => f.path), read, inputs.workspace_package)) chosen.add(path);
  }
  const globs = inputs.paths ?? [];
  for (const glob of globs) {
    if (!glob.startsWith("!") && !tracked.some((f) => matchesGlobList([glob], f.path))) throw unresolved(`${glob} matches no tracked file`);
  }
  const files = tracked.filter((f) => chosen.has(f.path) || matchesGlobList(globs, f.path));
  refuseOutsideLinks(cwd, files, tracked);
  return files;
}

/** Address a check in the repository at `cwd`. Refuses a tree that differs from `HEAD`. */
export async function addressCheck(cwd: string, check: ShellCheckDefinition, env: Env = process.env): Promise<CheckAddress> {
  const sealed = readSealedTree(cwd, env);
  if (!sealed.ok) throw new GatesError("dirty_tree", `The working tree does not match HEAD: ${sealed.reason}`);
  const files = selectInputs(cwd, check, sealed.tree.files);
  const profile = check.inputs!.env_profile;
  const os_arch = `${process.platform === "win32" ? "windows" : process.platform}-${process.arch}`;
  if (profile.os_arch !== undefined && profile.os_arch !== os_arch) throw unresolved(`${check.id} is declared for ${profile.os_arch}, and this is ${os_arch}`);
  const run = addressedRun(check, env);
  return {
    subject_sha: sealed.tree.subject_sha,
    inputs_sha: await computeInputsSha({ check: { ...check }, files }),
    env_digest: await computeEnvDigest({
      os_arch,
      runtimes: Object.fromEntries(profile.runtime.map((name) => [name, runtimeVersion(cwd, run.env, name)])),
      env: Object.fromEntries(allowedNames(check).map((name) => [name, env[name] ?? null])),
    }),
    files,
  };
}
