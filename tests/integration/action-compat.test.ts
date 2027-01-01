import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";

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

      // 3b. v2 caller with BOTH policy and token (hosted receipt policy) -> v2
      writeFileSync(outFile, "");
      const v2PolicyToken = spawnSync("bash", ["scripts/resolve-mode.sh"], {
        cwd: process.cwd(),
        env: {
          PATH: process.env.PATH,
          GATES_MODE: "auto",
          GATES_POLICY: "gates.yaml",
          ERIS_YAKS_TOKEN: "test-placeholder-value",
          GITHUB_OUTPUT: outFile,
        },
        encoding: "utf8",
      });
      expect(v2PolicyToken.status).toBe(0);
      expect(readFileSync(outFile, "utf8").trim()).toBe("mode=v2");

      // 3c. Execute run-v2.sh with a receipt-requiring gates.yaml and local receipts file
      const receiptWorkdir = join(dir, "receipt-repo");
      mkdirSync(receiptWorkdir, { recursive: true });
      writeFileSync(
        join(receiptWorkdir, "gates.yaml"),
        `schema: gates-policy@2
rules:
  - id: workflow-gates
    when: { always: true }
    require:
      - receipt:understand-scope
      - receipt:final-gates
`,
      );
      writeFileSync(
        join(receiptWorkdir, "receipts.json"),
        JSON.stringify([
          {
            schema: "gate-receipt@v2",
            gate: "understand-scope",
            issue: "ABC-10",
            verdict: "PASS",
            actor: "action-test",
            recorded_at: "2026-12-10T01:00:00.000Z",
            artifact: { _tag: "file", path: "scope.md", sha256: "a".repeat(64) },
            evidence: [],
          },
          {
            schema: "gate-receipt@v2",
            gate: "final-gates",
            issue: "ABC-10",
            verdict: "PASS",
            actor: "action-test",
            recorded_at: "2026-12-10T02:00:00.000Z",
            artifact: { _tag: "file", path: "final.diff", sha256: "b".repeat(64) },
            evidence: [],
          },
        ]),
      );
      writeFileSync(outFile, "");
      const v2ReceiptsRun = spawnSync("bash", ["scripts/run-v2.sh"], {
        cwd: process.cwd(),
        env: {
          PATH: process.env.PATH,
          HOME: process.env.HOME,
          GITHUB_ACTION_PATH: process.cwd(),
          GATES_POLICY: "gates.yaml",
          GATES_WORKDIR: receiptWorkdir,
          GATES_RECEIPTS: "receipts.json",
          GATES_ISSUE: "ABC-10",
          GITHUB_OUTPUT: outFile,
        },
        encoding: "utf8",
      });
      expect(v2ReceiptsRun.status).toBe(0);
      expect(readFileSync(outFile, "utf8")).toContain("verdict=pass");

      // 3d. Policy-declared receipts.path is NOT shadowed when action.yml sets default GATES_API_URL + GATES_RECEIPT_TOKEN
      writeFileSync(
        join(receiptWorkdir, "gates-local-default.yaml"),
        `schema: gates-policy@2
receipts:
  path: receipts.json
rules:
  - id: workflow-gates
    when: { always: true }
    require:
      - receipt:understand-scope
`,
      );
      writeFileSync(outFile, "");
      const v2PrecedenceRun = spawnSync("bash", ["scripts/run-v2.sh"], {
        cwd: process.cwd(),
        env: {
          PATH: process.env.PATH,
          HOME: process.env.HOME,
          GITHUB_ACTION_PATH: process.cwd(),
          GATES_POLICY: "gates-local-default.yaml",
          GATES_WORKDIR: receiptWorkdir,
          GATES_ISSUE: "ABC-10",
          GATES_RECEIPT_TOKEN: "test-placeholder-token",
          GATES_API_URL: "https://unreachable.invalid",
          GITHUB_OUTPUT: outFile,
        },
        encoding: "utf8",
      });
      expect(v2PrecedenceRun.status).toBe(0);
      expect(readFileSync(outFile, "utf8")).toContain("verdict=pass");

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

  // admits: boundary-io: runs the real v1 step with a stand-in eris; the GitHub token reaches `gh` only through the environment the step itself declares.
  test("the v1 step gives eris the job's GitHub token", () => {
    const base = join(process.cwd(), ".scratch");
    mkdirSync(base, { recursive: true });
    const dir = mkdtempSync(join(base, "action-v1-"));
    try {
      const action = parse(readFileSync("action.yml", "utf8")) as { runs: { steps: ReadonlyArray<{ name: string; run: string; env: Record<string, string> }> } };
      const step = action.runs.steps.find((s) => s.name === "Run gates (v1)")!;
      const values: Readonly<Record<string, string>> = { "github.token": "job-token", "inputs.token": "gates-token", "inputs.registry": "surfaces.yml" };
      const env = Object.fromEntries(
        Object.entries(step.env).map(([name, value]) => [name, value.replace(/\$\{\{\s*(.*?)\s*\}\}/g, (_m, expr: string) => values[expr] ?? "")]),
      );
      const eris = join(dir, "eris");
      writeFileSync(eris, '#!/bin/sh\necho "$GH_TOKEN|$ERIS_YAKS_TOKEN|$*"\n', { mode: 0o755 });
      const res = spawnSync("bash", ["-c", step.run], {
        env: { PATH: process.env.PATH, ERIS_BIN: eris, GITHUB_EVENT_PATH: "event.json", ...env },
        encoding: "utf8",
      });
      expect(res.stdout.trim()).toBe("job-token|gates-token|gate ci --event event.json --registry surfaces.yml");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
