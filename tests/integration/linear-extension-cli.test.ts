import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runCli, type LinearExtensionV1 } from "../../src/index";

function extractLinearExtension(markdown: string): LinearExtensionV1 {
  const match = /<!-- linear:extension (\{[^\n]*\}) -->/.exec(markdown);
  expect(match).not.toBeNull();
  const jsonText = match![1]!;
  expect(jsonText.includes("-->")).toBe(false);
  return JSON.parse(jsonText) as LinearExtensionV1;
}

describe("integration/linear-extension-cli", () => {
  // admits: integration: exercises parseGatesArgs, runCli, formatGithubPrComment, and scripts/run-v2.sh end-to-end across --format pr-comment, --pr-comment file output, --linear-extension, --agent/--model, and --model-without---agent refusal.
  test("gates eval CLI and scripts/run-v2.sh emit combined Markdown + linear:extension PR comments and reject invalid flags", async () => {
    const base = join(process.cwd(), ".scratch");
    mkdirSync(base, { recursive: true });
    const dir = mkdtempSync(join(base, "linear-ext-cli-"));
    try {
      const repoDir = join(dir, "sample-repo");
      mkdirSync(repoDir, { recursive: true });
      writeFileSync(
        join(repoDir, "pack.yaml"),
        `schema: check-pack@1
pack: demo@1
checks:
  - id: demo/arrow-check
    kind: shell
    command: ["node", "-e", "process.stdout.write('ok --> verified')"]
`,
      );

      // 1. --format pr-comment with --agent and --model on stdout + --pr-comment file
      const stdoutLines: Array<string> = [];
      const stderrLines: Array<string> = [];
      const commentFile = join(dir, "pr-comment.md");
      const stepSummaryFile = join(dir, "step-summary.md");
      const ghOutputFile = join(dir, "gh-output.txt");
      writeFileSync(stepSummaryFile, "");
      writeFileSync(ghOutputFile, "");

      const code = await runCli(
        [
          "eval",
          "--cwd",
          repoDir,
          "--pack",
          join(repoDir, "pack.yaml"),
          "--format",
          "pr-comment",
          "--pr-comment",
          commentFile,
          "--linear-extension",
          "--agent",
          "opencode",
          "--model",
          "gemini-4-neon",
          "--github-step-summary",
          stepSummaryFile,
          "--github-output",
          ghOutputFile,
        ],
        {
          cwd: process.cwd(),
          stdout: (line) => stdoutLines.push(line),
          stderr: (line) => stderrLines.push(line),
        },
      );

      expect(code).toBe(0);
      expect(stderrLines).toEqual([]);
      const stdoutDoc = stdoutLines.join("\n");
      expect(stdoutDoc).toContain("## Composable Gates v2 — PASS");
      expect(stdoutDoc).toContain("| `demo/arrow-check` | `demo@1` | **pass** |");

      const ext = extractLinearExtension(stdoutDoc);
      expect(ext.version).toBe(1);
      expect(ext.plugins[0]).toEqual({
        plugin: "onBehalfOf",
        agent: "opencode",
        model: "gemini-4-neon",
      });
      expect(ext.plugins[1]?.plugin).toBe("riskScore");
      if (ext.plugins[1]?.plugin === "riskScore") {
        expect(ext.plugins[1].level).toBe(1);
        expect(ext.plugins[1].areas?.[0]?.name).toBe("demo/arrow-check");
      }

      // File written by --pr-comment and --github-step-summary (with --linear-extension) match
      const fileDoc = readFileSync(commentFile, "utf8");
      expect(extractLinearExtension(fileDoc)).toEqual(ext);
      expect(extractLinearExtension(readFileSync(stepSummaryFile, "utf8"))).toEqual(ext);
      expect(readFileSync(ghOutputFile, "utf8")).toContain(`pr_comment_path=${commentFile}`);

      // 2. --model without --agent fails closed with exit code 2 (invalid_arguments)
      const badErr: Array<string> = [];
      const badCode = await runCli(["eval", "--cwd", repoDir, "--pack", join(repoDir, "pack.yaml"), "--model", "gpt-5"], {
        cwd: process.cwd(),
        stdout: () => {},
        stderr: (line) => badErr.push(line),
      });
      expect(badCode).toBe(2);
      expect(badErr.join("\n")).toContain("invalid_arguments");

      // 3. scripts/run-v2.sh wires GATES_PR_COMMENT_OUT, GATES_AGENT, and GATES_MODEL
      const actionCommentFile = join(dir, "action-pr-comment.md");
      const actionOutFile = join(dir, "action-output.txt");
      const actionSummaryFile = join(dir, "action-summary.md");
      writeFileSync(actionOutFile, "");
      writeFileSync(actionSummaryFile, "");
      const v2Run = spawnSync("bash", ["scripts/run-v2.sh"], {
        cwd: process.cwd(),
        env: {
          PATH: process.env.PATH,
          HOME: process.env.HOME,
          GITHUB_ACTION_PATH: process.cwd(),
          GATES_WORKDIR: repoDir,
          GATES_PACK: join(repoDir, "pack.yaml"),
          GATES_PR_COMMENT_OUT: actionCommentFile,
          GATES_AGENT: "claude",
          GATES_MODEL: "claude-sonnet-4-6",
          GITHUB_OUTPUT: actionOutFile,
          GITHUB_STEP_SUMMARY: actionSummaryFile,
        },
        encoding: "utf8",
      });
      expect(v2Run.status).toBe(0);
      expect(readFileSync(actionOutFile, "utf8")).toContain(`pr_comment_path=${actionCommentFile}`);
      const actionExt = extractLinearExtension(readFileSync(actionCommentFile, "utf8"));
      expect(actionExt.plugins[0]).toEqual({
        plugin: "onBehalfOf",
        agent: "claude",
        model: "claude-sonnet-4-6",
      });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
