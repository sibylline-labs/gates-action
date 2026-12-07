import { describe, expect, test } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runCleanRoomInstallCheck } from "../../src/packs/launch-readiness/clean-room";

describe("packs/launch-readiness/clean-room-install", () => {
  // admits: boundary-io: exercises real npm pack, archive inspection, isolated consumer npm install under stripped env, and fails red on a broken tarball missing its declared dist bin.
  test("passes healthy package under stripped env and fails red on broken tarball missing declared bin", () => {
    const base = join(process.cwd(), ".scratch");
    mkdirSync(base, { recursive: true });
    const dir = mkdtempSync(join(base, "clean-room-test-"));
    try {
      mkdirSync(join(dir, "dist"), { recursive: true });
      writeFileSync(
        join(dir, "package.json"),
        JSON.stringify({
          name: "clean-room-fixture",
          version: "1.0.0",
          type: "module",
          bin: { crfix: "dist/cli.mjs" },
          files: ["dist"],
          dependencies: {},
        }),
      );
      writeFileSync(
        join(dir, "dist/cli.mjs"),
        `#!/usr/bin/env node
if (process.env.SECRET_HOUSE_TOKEN) { process.exit(9); }
console.log("Usage: crfix --help");
`,
      );
      chmodSync(join(dir, "dist/cli.mjs"), 0o755);

      const ctx = {
        cwd: dir,
        subjectSha: "69af4dddb953a4e8bebcbaead6fa68ef1a8d2363",
        actor: "test",
        changedFiles: [],
        env: { ...process.env, SECRET_HOUSE_TOKEN: "should-be-stripped" },
      };

      const pass = runCleanRoomInstallCheck({}, ctx);
      expect(pass.verdict).toBe("pass");

      // Broken tarball 1: declared dist/cli.mjs was never built before npm pack
      rmSync(join(dir, "dist"), { recursive: true, force: true });
      writeFileSync(join(dir, "README.md"), "# broken\n");

      const failMissing = runCleanRoomInstallCheck({}, ctx);
      expect(failMissing.verdict).toBe("fail");
      const diag = (failMissing.evidence.diagnostics ?? []).map((d) => d.message).join("\n");
      expect(diag).toContain("package/dist/cli.mjs");

      // Broken tarball 2: bin exists, but imports an unpacked file -> fails during clean-room smoke run
      mkdirSync(join(dir, "dist"), { recursive: true });
      writeFileSync(join(dir, "dist/cli.mjs"), '#!/usr/bin/env node\nimport "./missing-dep.mjs";\n');
      chmodSync(join(dir, "dist/cli.mjs"), 0o755);

      const failBrokenImport = runCleanRoomInstallCheck({}, ctx);
      expect(failBrokenImport.verdict).toBe("fail");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
