import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

describe("integration/action-compat", () => {
  // admits: integration: exercises scripts/resolve-mode.sh and scripts/run-v2.sh against real dist/gates.mjs to verify v1 backwards compatibility, v1 missing-token refusal, and zero-SaaS v2 execution.
  test("resolve-mode preserves v1 token mode, fails closed without token, and run-v2 executes bundled dist/gates.mjs", () => {
    const base = join(process.cwd(), ".scratch");
    mkdirSync(base, { recursive: true });
    const dir = mkdtempSync(join(base, "action-compat-"));
    try {
      const outFile = join(dir, "github-output.txt");
      const summaryFile = join(dir, "github-summary.md");
      const attFile = join(dir, "attestations.json");

      // 1. Existing v1 caller (token set, no pack/policy) -> v1
      writeFileSync(outFile, "");
      const v1 = spawnSync("bash", ["scripts/resolve-mode.sh"], {
        cwd: process.cwd(),
        env: {
          PATH: process.env.PATH,
          GATES_MODE: "auto",
          ERIS_YAKS_TOKEN: "test-placeholder-value",
          GITHUB_OUTPUT: outFile,
        },
        encoding: "utf8",
      });
      expect(v1.status).toBe(0);
      expect(readFileSync(outFile, "utf8").trim()).toBe("mode=v1");

      // 2. Neither token nor pack/policy/gates.yaml -> fails closed
      const emptyWorkdir = join(dir, "empty-repo");
      mkdirSync(emptyWorkdir, { recursive: true });
      const missing = spawnSync("bash", ["scripts/resolve-mode.sh"], {
        cwd: process.cwd(),
        env: {
          PATH: process.env.PATH,
          GATES_MODE: "auto",
          GATES_WORKDIR: emptyWorkdir,
        },
        encoding: "utf8",
      });
      expect(missing.status).toBe(1);
      expect(missing.stdout).toContain("v1 mode requires the 'token' input");

      // 3. v2 caller (pack: launch-readiness@1, zero token) -> v2
      writeFileSync(outFile, "");
      const v2Mode = spawnSync("bash", ["scripts/resolve-mode.sh"], {
        cwd: process.cwd(),
        env: {
          PATH: process.env.PATH,
          GATES_MODE: "auto",
          GATES_PACK: "launch-readiness@1",
          GITHUB_OUTPUT: outFile,
        },
        encoding: "utf8",
      });
      expect(v2Mode.status).toBe(0);
      expect(readFileSync(outFile, "utf8").trim()).toBe("mode=v2");

      // 4. Execute run-v2.sh against this repository itself (dogfood!)
      writeFileSync(outFile, "");
      writeFileSync(summaryFile, "");
      const v2Run = spawnSync("bash", ["scripts/run-v2.sh"], {
        cwd: process.cwd(),
        env: {
          PATH: process.env.PATH,
          HOME: process.env.HOME,
          GITHUB_ACTION_PATH: process.cwd(),
          GATES_PACK: "launch-readiness@1",
          GATES_WORKDIR: process.cwd(),
          GATES_ATTESTATIONS_OUT: attFile,
          GITHUB_OUTPUT: outFile,
          GITHUB_STEP_SUMMARY: summaryFile,
        },
        encoding: "utf8",
      });
      expect(v2Run.status).toBe(0);
      const outputs = readFileSync(outFile, "utf8");
      expect(outputs).toContain("verdict=pass");
      expect(outputs).toContain(`attestations_path=${attFile}`);
      expect(readFileSync(summaryFile, "utf8")).toContain("Composable Gates v2");

      // Verify emitted bundle via bundled CLI
      const verify = spawnSync("node", ["dist/gates.mjs", "verify-attestation", attFile], {
        cwd: process.cwd(),
        encoding: "utf8",
      });
      expect(verify.status).toBe(0);
      expect(verify.stdout).toContain("PASS");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);
});
