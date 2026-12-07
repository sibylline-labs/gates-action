/**
 * Publishable package and CLI binary auto-discovery for launch-readiness@1.
 * Handles single-package repos and private monorepo roots with a publishable workspace package.
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join, resolve } from "node:path";

export interface DiscoveredPackage {
  readonly packageDir: string;
  readonly name: string;
  readonly bins: Readonly<Record<string, string>>;
  readonly dependencies: Readonly<Record<string, string>>;
  readonly engines: Readonly<Record<string, string>>;
}

interface RawPackageJson {
  readonly name?: unknown;
  readonly private?: unknown;
  readonly workspaces?: unknown;
  readonly bin?: unknown;
  readonly dependencies?: unknown;
  readonly engines?: unknown;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function parseBins(raw: RawPackageJson): Record<string, string> {
  const bins: Record<string, string> = {};
  if (typeof raw.bin === "string" && raw.bin.length > 0 && typeof raw.name === "string") {
    const shortName = raw.name.includes("/") ? raw.name.split("/").pop()! : raw.name;
    bins[shortName] = raw.bin;
  } else if (isRecord(raw.bin)) {
    for (const [k, v] of Object.entries(raw.bin)) {
      if (typeof v === "string" && v.length > 0) bins[k] = v;
    }
  }
  return bins;
}

function readPackageAt(dir: string): DiscoveredPackage | null {
  const pkgPath = join(dir, "package.json");
  if (!existsSync(pkgPath)) return null;
  let raw: RawPackageJson;
  try {
    raw = JSON.parse(readFileSync(pkgPath, "utf8")) as RawPackageJson;
  } catch {
    return null;
  }
  if (!isRecord(raw) || typeof raw.name !== "string") return null;
  const deps: Record<string, string> = {};
  if (isRecord(raw.dependencies)) {
    for (const [k, v] of Object.entries(raw.dependencies)) {
      if (typeof v === "string") deps[k] = v;
    }
  }
  const engines: Record<string, string> = {};
  if (isRecord(raw.engines)) {
    for (const [k, v] of Object.entries(raw.engines)) {
      if (typeof v === "string") engines[k] = v;
    }
  }
  return {
    packageDir: dir,
    name: raw.name,
    bins: parseBins(raw),
    dependencies: deps,
    engines,
  };
}

function workspaceCandidateDirs(rootDir: string, workspaces: unknown): Array<string> {
  const patterns: Array<string> = Array.isArray(workspaces)
    ? workspaces.filter((x): x is string => typeof x === "string")
    : isRecord(workspaces) && Array.isArray(workspaces.packages)
      ? workspaces.packages.filter((x): x is string => typeof x === "string")
      : [];
  const dirs: Array<string> = [];
  for (const pat of patterns) {
    if (pat.endsWith("/*")) {
      const parent = resolve(rootDir, pat.slice(0, -2));
      if (!existsSync(parent)) continue;
      for (const entry of readdirSync(parent).sort()) {
        const child = join(parent, entry);
        if (statSync(child, { throwIfNoEntry: false })?.isDirectory()) dirs.push(child);
      }
    } else {
      const target = resolve(rootDir, pat);
      if (statSync(target, { throwIfNoEntry: false })?.isDirectory()) dirs.push(target);
    }
  }
  return dirs;
}

/** Discover the target publishable package in `cwd` (or explicit `packageDirOverride`). */
export function discoverPackage(cwd: string, packageDirOverride?: string): DiscoveredPackage | null {
  if (packageDirOverride !== undefined && packageDirOverride.length > 0) {
    return readPackageAt(resolve(cwd, packageDirOverride));
  }
  const rootPkgPath = join(cwd, "package.json");
  if (!existsSync(rootPkgPath)) return null;
  let rootRaw: RawPackageJson;
  try {
    rootRaw = JSON.parse(readFileSync(rootPkgPath, "utf8")) as RawPackageJson;
  } catch {
    return null;
  }
  const rootPkg = readPackageAt(cwd);
  if (rootPkg !== null && rootRaw.private !== true) return rootPkg;
  if (rootPkg !== null && Object.keys(rootPkg.bins).length > 0) return rootPkg;

  const candidates = workspaceCandidateDirs(cwd, rootRaw.workspaces)
    .map((d) => ({ dir: d, pkg: readPackageAt(d), raw: existsSync(join(d, "package.json")) ? (JSON.parse(readFileSync(join(d, "package.json"), "utf8")) as RawPackageJson) : null }))
    .filter((c) => c.pkg !== null && c.raw?.private !== true);

  const withBin = candidates.find((c) => Object.keys(c.pkg!.bins).length > 0);
  if (withBin !== undefined) return withBin.pkg!;
  return candidates[0]?.pkg ?? rootPkg;
}

/** Determine the argv prefix to execute a package's declared bin script directly. */
export function resolveBinArgv(binAbsPath: string): ReadonlyArray<string> {
  if (!existsSync(binAbsPath)) return [binAbsPath];
  const firstLine = readFileSync(binAbsPath, "utf8").split("\n", 1)[0] ?? "";
  if (firstLine.startsWith("#!") && firstLine.includes("bun")) return ["bun", binAbsPath];
  if (firstLine.startsWith("#!") && firstLine.includes("node")) return ["node", binAbsPath];
  if (binAbsPath.endsWith(".ts") || binAbsPath.endsWith(".mts")) return ["bun", binAbsPath];
  if (binAbsPath.endsWith(".js") || binAbsPath.endsWith(".mjs") || binAbsPath.endsWith(".cjs")) {
    return ["node", binAbsPath];
  }
  return [binAbsPath];
}

export function normalizeTarBinPath(binRelPath: string): string {
  const cleaned = binRelPath.replaceAll("\\", "/").replace(/^\.\//, "");
  return `package/${cleaned}`;
}

export function binBasename(binRelPath: string): string {
  return basename(binRelPath);
}
