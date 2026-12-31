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
const CATALOG_KEYS = ["catalog", "catalogs"] as const;
/** Specs that name a path: `file:x`, `link:x`, `portal:x`, `exec:x`, or a bare `./x`, `../x`, `/x`, `~/x`. */
const PATH_SPEC_RE = /^(?:(?:file|link|portal|exec):(.*)|((?:\.{1,2}|~)?\/.*|\.{1,2}))$/s;
/** `npm:name@range` installs one package under another's name. */
const ALIAS_RE = /^((?:@[^/@]+\/)?[^/@]+)(?:@|$)/;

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

  const workspaces = isRecord(root.workspaces) ? root.workspaces : {};
  const pnpm = isRecord(root.pnpm) ? root.pnpm : {};
  let shared: Json = {};
  if (files.has("pnpm-workspace.yaml")) {
    try {
      const doc = parse(readText("pnpm-workspace.yaml"), { maxAliasCount: 25 }) as unknown;
      if (isRecord(doc)) shared = doc;
    } catch {
      throw unresolved("pnpm-workspace.yaml is not valid YAML");
    }
  }
  const patterns = [...strings(root.workspaces), ...strings(workspaces.packages), ...strings(shared.packages)];
  const manifests = patterns.map((p) => p.replace(/^(!?)(?:\.\/)?(.*?)\/*$/, "$1$2/package.json"));
  const packages = new Map<string, Json>();
  for (const path of tracked) {
    if (path.endsWith("/package.json") && matchesGlobList(manifests, path)) packages.set(posix.dirname(path), manifest(path));
  }
  if (!packages.has(target)) throw unresolved(`${target} is not a workspace package`);

  // The root's own dependencies are hoisted to where every package can load them.
  const reached = new Map<string, Json>([[".", root], [target, packages.get(target)!]]);
  const extra = new Set<string>();
  let everything = false;
  const add = (dir: string): void => {
    if (dir === ".") everything = true;
    else if (!reached.has(dir)) reached.set(dir, packages.get(dir) ?? (files.has(`${dir}/package.json`) ? manifest(`${dir}/package.json`) : {}));
  };
  /** Take in the file or directory at `path`, which `from` depends on. */
  const addPath = (from: string, path: string): void => {
    const clean = posix.normalize(path).replace(/(.)\/$/, "$1");
    if (posix.isAbsolute(clean) || /^(?:~|[A-Za-z]:|\.\.(?:\/|$))/.test(clean)) throw unresolved(`${from} depends on a path outside the repository`);
    if (files.has(clean)) extra.add(clean);
    else if (clean === "." || tracked.some((file) => file.startsWith(`${clean}/`))) add(clean);
    else throw unresolved(`${from} depends on ${clean}, whose files are not tracked`);
  };
  const addNamed = (name: string): boolean => {
    let found = false;
    for (const [dir, pkg] of [[".", root] as const, ...packages]) {
      if (pkg.name !== name) continue;
      add(dir);
      found = true;
    }
    return found;
  };
  const addSpec = (dir: string, name: string, spec: string): void => {
    const from = `${dir === "." ? "" : `${dir}/`}package.json`;
    const path = PATH_SPEC_RE.exec(spec);
    if (path !== null) {
      const to = (path[1] ?? path[2])!;
      return addPath(from, /^[/~]/.test(to) ? to : posix.join(dir, to));
    }
    if (spec.startsWith("patch:")) {
      // Yarn: `patch:<package>#<path>&<path>`. `~/` is the repository root, and `builtin<...>` ships with Yarn.
      for (const part of (spec.split("#")[1] ?? "").split("&")) {
        const patch = part.replace(/^optional!/, "").replace(/^~(?=builtin<)/, "").replace(/::.*$/, "");
        if (patch !== "" && !patch.startsWith("builtin<")) addPath(from, patch.startsWith("~/") ? patch.slice(2) : posix.join(dir, patch));
      }
      return;
    }
    const byName = addNamed(name);
    if (spec.startsWith("npm:")) addNamed(ALIAS_RE.exec(spec.slice(4))?.[1] ?? "");
    if (!spec.startsWith("workspace:")) return;
    const rest = spec.slice("workspace:".length);
    if (/^\.{1,2}(?:\/|$)/.test(rest)) return addPath(from, posix.join(dir, rest));
    if (packages.has(rest)) return add(rest);
    if (!addNamed(ALIAS_RE.exec(rest)?.[1] ?? "") && !byName) throw unresolved(`${from} depends on workspace package ${name}, which does not exist`);
  };

  for (const from of [root, workspaces, pnpm, shared]) {
    for (const [name, spec] of [...CATALOG_KEYS, "overrides"].flatMap((key) => specs(from[key]))) addSpec(".", name, spec);
    for (const [, patch] of specs(from.patchedDependencies)) addPath("package.json", patch);
  }
  for (const [dir, json] of reached) {
    for (const [name, spec] of DEPENDENCY_KEYS.flatMap((key) => specs(json[key]))) addSpec(dir, name, spec);
  }
  // The root package owns every file that no other package does, so nothing narrower than all of them is safe.
  if (everything) return files;

  const prefixes = [...PATCH_DIRS, ...[...reached.keys()].filter((dir) => dir !== ".").map((dir) => `${dir}/`)];
  return new Set(
    tracked.filter((path) => LOCKFILES.has(path) || ROOT_CONFIG_RE.test(path) || extra.has(path) || prefixes.some((prefix) => path.startsWith(prefix))),
  );
}
