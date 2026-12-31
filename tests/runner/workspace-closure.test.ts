import { describe, expect, test } from "bun:test";
import { computeInputsSha } from "../../src/core/attestation-inputs";
import { workspaceInputs } from "../../src/runner/workspace-closure";

const pkg = (name: string, extra: Record<string, unknown> = {}): string => JSON.stringify({ name, ...extra });
const BASE: Readonly<Record<string, string>> = {
  "package.json": JSON.stringify({ workspaces: ["packages/*", "!packages/skipped"], devDependencies: { hoisted: "workspace:*" } }),
  "bun.lock": "{}",
  "tsconfig.base.json": "{}",
  "README.md": "",
  "packages/app/package.json": pkg("app", { dependencies: { lib: "workspace:*" } }),
  "packages/app/src/index.ts": "",
  "packages/lib/package.json": pkg("lib", { peerDependencies: { "renamed-base": "workspace:base@*" } }),
  "packages/base/package.json": pkg("base", { dependencies: { app: "workspace:*" } }),
  "packages/hoisted/package.json": pkg("hoisted"),
  "packages/other/package.json": pkg("other"),
  "packages/skipped/package.json": pkg("skipped"),
};
const inputs = (change: Record<string, string | undefined> = {}, target = "packages/app"): ReadonlyArray<string> => {
  const files = Object.fromEntries(Object.entries({ ...BASE, ...change }).filter((e): e is [string, string] => e[1] !== undefined));
  return [...workspaceInputs(Object.keys(files), (path) => files[path]!, target)].sort();
};

describe("runner/workspace-closure", () => {
  // admits: algorithmic: a package missed by the walk gives a false skip after it changes; cycles, aliases and hoisting are where a walk misses one.
  test("follows aliases, cycles and the root's own dependencies, and leaves the rest out", () => {
    expect(inputs()).toEqual([
      "bun.lock",
      "package.json",
      "packages/app/package.json",
      "packages/app/src/index.ts",
      "packages/base/package.json",
      "packages/hoisted/package.json",
      "packages/lib/package.json",
      "tsconfig.base.json",
    ]);
  });

  // admits: algorithmic: local paths, overrides, patches and pnpm's own workspace file are other ways one directory feeds another.
  test("follows file: and link: paths, overrides, patches and pnpm workspaces", () => {
    const app = (spec: string) => ({ "packages/app/package.json": pkg("app", { dependencies: { tool: spec } }), "tools/x/index.js": "" });
    expect(inputs(app("file:../../tools/x"))).toContain("tools/x/index.js");
    expect(inputs(app("link:../../tools/x/"))).toContain("tools/x/index.js");
    expect(inputs(app("../../tools/x"))).toContain("tools/x/index.js");
    expect(inputs(app("patch:z@npm%3A1.0.0#~/tools/x/index.js&optional!builtin<z>"))).toContain("tools/x/index.js");
    for (const local of ["file:tools/x", "./tools/x", "link:tools/x"]) {
      const rootPackage = (extra: Record<string, unknown>) => ({ "package.json": JSON.stringify({ workspaces: ["packages/*"], ...extra }), "tools/x/index.js": "" });
      for (const extra of [
        { dependencies: { tool: local } },
        { resolutions: { tool: local } },
        { pnpm: { overrides: { tool: local } } },
        { workspaces: { packages: ["packages/*"], catalog: { tool: local } } },
        { catalogs: { dev: { tool: local } } },
      ]) {
        expect(inputs(rootPackage(extra))).toContain("tools/x/index.js");
      }
      expect(inputs({ ...rootPackage({}), "pnpm-workspace.yaml": `overrides:\n  tool: "${local}"\n` })).toContain("tools/x/index.js");
    }
    for (const spec of ["npm:other", "npm:other@1", "workspace:packages/other", "workspace:other@^1", "workspace:../other"]) {
      expect(inputs(app(spec))).toContain("packages/other/package.json");
    }
    const vendored = { ".vendor/tool/index.js": "", "tool-1.0.0.tgz": "", "vendor/a/tool/index.js": "", "vendor/tool/index.js": "" };
    for (const [spec, file] of [[".vendor/tool", ".vendor/tool/index.js"], ["tool-1.0.0.tgz", "tool-1.0.0.tgz"], ["vendor/a/tool", "vendor/a/tool/index.js"], ["vendor/tool", "vendor/tool/index.js"]] as const) {
      expect(inputs({ ...vendored, "package.json": JSON.stringify({ workspaces: ["packages/*"], dependencies: { tool: spec } }) })).toContain(file);
    }
    const wrapped = inputs({ ...app("patch:tool@file%3A../../tools/x#../../fixes/w.patch"), "fixes/w.patch": "" });
    expect(wrapped).toEqual(expect.arrayContaining(["tools/x/index.js", "fixes/w.patch"]));
    // The root package's files are every file no other package owns.
    expect(inputs(app("link:../.."))).toContain("README.md");
    const root = JSON.stringify({ workspaces: { packages: ["./packages/*/"] }, overrides: { a: { b: "file:./tools/x" } }, patchedDependencies: { "z@1.0.0": "fixes/z.patch" } });
    const viaRoot = inputs({ "package.json": root, "tools/x/index.js": "", "fixes/z.patch": "", "patches/y.patch": "" });
    expect(viaRoot).toEqual(expect.arrayContaining(["tools/x/index.js", "fixes/z.patch", "patches/y.patch"]));
    const pnpm = inputs({ "package.json": "{}", "bun.lock": undefined, "pnpm-lock.yaml": "", "pnpm-workspace.yaml": 'packages:\n  - "packages/**"\n' });
    expect(pnpm).toEqual(expect.arrayContaining(["packages/base/package.json", "pnpm-workspace.yaml", "pnpm-lock.yaml"]));
  });

  // admits: algorithmic: these are remote or select another package by pattern; refusing them would refuse ordinary repositories.
  test("accepts remote specs and override selectors", () => {
    const remote = ["^1.0.0", ">=1 <2 || 3", "latest", "*", "", "catalog:", "catalog:dev", "npm:@s/x@1", "user/repo", "user/repo#feature/x", "github:user/repo", "git+ssh://git@github.com/u/r.git", "git@github.com:u/r.git", "https://example.com/x.tgz", "jsr:@s/x@1"];
    for (const spec of remote) expect([spec, inputs({ "packages/app/package.json": pkg("app", { dependencies: { "@s/tool": spec, lib: "workspace:*" } }) })]).toEqual([spec, inputs()]);
    for (const key of ["lib@1", "foo>lib", "**/lib", "foo@1>lib@2"]) {
      const root = { workspaces: ["packages/*"], devDependencies: { hoisted: "workspace:*" }, resolutions: { [key]: "workspace:*" } };
      expect([key, inputs({ "package.json": JSON.stringify(root) })]).toEqual([key, inputs()]);
    }
  });

  // admits: algorithmic: an unresolved part of the graph must refuse, because leaving it out would look like a smaller closure.
  test("refuses what it cannot resolve", () => {
    const app = (spec: string) => ({ "packages/app/package.json": pkg("app", { dependencies: { tool: spec } }) });
    const cases: ReadonlyArray<() => unknown> = [
      () => inputs({}, "packages/missing"),
      () => inputs({}, "packages/skipped"),
      () => inputs({ "bun.lock": undefined }),
      () => inputs({ "package.json": undefined }),
      () => inputs({ "packages/lib/package.json": "{" }),
      () => inputs({ "pnpm-workspace.yaml": "packages: [" }),
      () => inputs(app("file:../../../outside")),
      () => inputs(app("file:../../untracked")),
      () => inputs(app("file:/opt/tool")),
      () => inputs(app("/opt/tool")),
      () => inputs(app("~/tool")),
      () => inputs(app("link:tool")),
      () => inputs(app("workspace:*")),
      () => inputs(app("missing-1.0.0.tgz")),
      () => inputs(app("vendor/a/missing")),
      () => inputs(app("C:\\tool")),
      () => inputs(app("patch:tool@file%3A../../gone#~builtin<x>")),
      () => inputs({ "package.json": JSON.stringify({ workspaces: ["packages/*", "libs/[a-z]"] }) }),
      () => inputs({ "package.json": JSON.stringify({ workspaces: ["packages/*", "libs/@(a|b)"] }) }),
      () => inputs({ "package.json": JSON.stringify({ workspaces: ["packages/*"], pnpm: { packageExtensions: { x: { dependencies: { y: "file:gone" } } } } }) }),
      () => inputs(app("patch:z@npm%3A1.0.0#./gone.patch")),
    ];
    for (const run of cases) expect(run).toThrow(expect.objectContaining({ code: "inputs_unresolved" }));
  });

  // admits: algorithmic: a property over many trees; one fixture cannot show that no order matters and every single-file change does.
  test("a digest ignores order and changes with any one file's bytes, mode or path", async () => {
    let seed = 7;
    const next = (n: number): number => (seed = (seed * 48_271) % 2_147_483_647) % n;
    const hex = (): string => Array.from({ length: 40 }, () => next(16).toString(16)).join("");
    for (let round = 0; round < 25; round++) {
      const files = Array.from({ length: 1 + next(12) }, (_, i) => ({ path: `d${next(4)}/f${i}`, mode: next(2) ? "100644" : "100755", blob_sha: hex() }));
      const sha = (list: typeof files) => computeInputsSha({ check: { id: "a/b" }, files: list });
      const before = await sha(files);
      expect(await sha([...files].sort(() => next(3) - 1))).toBe(before);
      const at = next(files.length);
      const edit = (change: (f: (typeof files)[number]) => Partial<(typeof files)[number]>) => files.map((f, i) => (i === at ? { ...f, ...change(f) } : f));
      const flipped = await sha(edit((f) => ({ blob_sha: (f.blob_sha[0] === "0" ? "1" : "0") + f.blob_sha.slice(1) })));
      const chmod = await sha(edit((f) => ({ mode: f.mode === "100644" ? "100755" : "100644" })));
      const moved = await sha(edit((f) => ({ path: `${f.path}x` })));
      expect(new Set([before, flipped, chmod, moved]).size).toBe(4);
    }
  });
});
