/**
 * The files a JavaScript or TypeScript workspace package depends on inside its repository: itself,
 * the workspace packages it reaches, and the root files that steer an install, a build or a test.
 */

import { posix } from "node:path";
import { parse } from "yaml";
import { GatesError } from "../core/errors";
import { matchesGlobList } from "../core/glob";

const LOCKFILES: ReadonlySet<string> = new Set(["bun.lock", "bun.lockb", "package-lock.json", "npm-shrinkwrap.json", "pnpm-lock.yaml", "yarn.lock"]);
const ROOT_CONFIG_RE =
  /^(?:package\.json|\.npmrc|\.yarnrc(?:\.yml)?|\.pnp\.c?js|\.pnpmfile\.cjs|pnpm-workspace\.yaml|bunfig\.toml|tsconfig[^/]*\.json|\.(?:bun|node)-version|\.nvmrc|\.tool-versions)$/;
const PATCH_DIRS = ["patches/", ".yarn/patches/"];
const DEPENDENCY_KEYS = ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies", "overrides", "resolutions"] as const;
const LOCAL_SPEC_RE = /^(?:file|link|portal|workspace):(\.{1,2}(?:\/.*)?)$/;
/** `workspace:name@range` and `npm:name@range` install one package under another's name. */
const ALIAS_SPEC_RE = /^(?:workspace|npm):((?:@[^/@]+\/)?[^/@]+)@/;

type Json = Readonly<Record<string, unknown>>;
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const strings = (v: unknown): ReadonlyArray<string> => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const unresolved = (detail: string): GatesError => new GatesError("inputs_unresolved", detail);

/** Every `[name, spec]` in a dependency map. Overrides nest, so this walks down. */
function specs(value: unknown): ReadonlyArray<readonly [string, string]> {
  if (!isRecord(value)) return [];
  return Object.entries(value).flatMap(([name, spec]) => (typeof spec === "string" ? [[name, spec] as const] : specs(spec)));
}

/** Pick the inputs of `target` out of `tracked`, the repository's file list. `readText` reads one tracked file. */
export function workspaceInputs(tracked: ReadonlyArray<string>, readText: (path: string) => string, target: string): ReadonlySet<string> {
  const files = new Set(tracked);
  const manifest = (path: string): Json => {
    try {
      const value = JSON.parse(readText(path)) as unknown;
      if (isRecord(value)) return value;
    } catch {
      // Reported below, with the path and without the parser's text.
    }
    throw unresolved(`${path} is not a JSON object`);
  };
  if (!files.has("package.json")) throw unresolved("workspace_package needs a package.json at the repository root");
  if (!tracked.some((path) => LOCKFILES.has(path))) throw unresolved("workspace_package needs a tracked lockfile at the repository root");
  const root = manifest("package.json");

  let patterns = strings(isRecord(root.workspaces) ? root.workspaces.packages : root.workspaces);
  if (files.has("pnpm-workspace.yaml")) {
    let doc: unknown;
    try {
      doc = parse(readText("pnpm-workspace.yaml"), { maxAliasCount: 25 });
    } catch {
      throw unresolved("pnpm-workspace.yaml is not valid YAML");
    }
    patterns = [...patterns, ...strings(isRecord(doc) ? doc.packages : undefined)];
  }
  const manifests = patterns.map((p) => p.replace(/^(!?)(?:\.\/)?(.*?)\/*$/, "$1$2/package.json"));
  const packages = new Map<string, Json>();
  for (const path of tracked) {
    if (path.endsWith("/package.json") && matchesGlobList(manifests, path)) packages.set(posix.dirname(path), manifest(path));
  }
  if (!packages.has(target)) throw unresolved(`${target} is not a workspace package`);

  // The root's own dependencies are hoisted to where every package can load them.
  const reached = new Map<string, Json>([[".", root], [target, packages.get(target)!]]);
  const add = (dir: string): void => {
    if (!reached.has(dir)) reached.set(dir, packages.get(dir) ?? (files.has(`${dir}/package.json`) ? manifest(`${dir}/package.json`) : {}));
  };
  const extra = new Set<string>();
  for (const [dir, json] of reached) {
    for (const [name, spec] of DEPENDENCY_KEYS.flatMap((key) => specs(json[key]))) {
      const wanted = ALIAS_SPEC_RE.exec(spec)?.[1] ?? name;
      for (const [candidate, pkg] of packages) if (pkg.name === wanted || pkg.name === name) add(candidate);
      const local = LOCAL_SPEC_RE.exec(spec)?.[1];
      if (local === undefined) continue;
      const path = posix.join(dir, local).replace(/\/$/, "");
      if (path === ".") continue;
      if (path.startsWith("..")) throw unresolved(`${dir}/package.json depends on ${name}, which is outside the repository`);
      if (files.has(path)) extra.add(path);
      else if (tracked.some((file) => file.startsWith(`${path}/`))) add(path);
      else throw unresolved(`${dir}/package.json depends on ${name}, whose files are not tracked`);
    }
  }

  const pnpm = isRecord(root.pnpm) ? root.pnpm : {};
  for (const [, patch] of [...specs(root.patchedDependencies), ...specs(pnpm.patchedDependencies)]) extra.add(posix.normalize(patch));
  const prefixes = [...PATCH_DIRS, ...[...reached.keys()].filter((dir) => dir !== ".").map((dir) => `${dir}/`)];
  return new Set(
    tracked.filter((path) => LOCKFILES.has(path) || ROOT_CONFIG_RE.test(path) || extra.has(path) || prefixes.some((prefix) => path.startsWith(prefix))),
  );
}
