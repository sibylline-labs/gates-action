/** `gates plan`: renders a preflight as text, JSON or a GitHub Actions matrix. */

import { appendFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { planGates, type GatesPlan, type PlannedCheck } from "../runner/plan";
import { HOSTED_HELP_TEXT, hostedOptions } from "./args-hosted";
import type { PlanCliArgs } from "./args-plan";
import type { CliIo } from "./main";

export const PLAN_HELP_TEXT = `Usage: gates plan [options]

Report which checks a run would skip and which it would run. Nothing is executed.

Options:
  --policy <file>              Path to gates-policy@2 YAML/JSON file (default: gates.yaml when present)
  --pack <ref>                 Built-in pack or local check-pack@1 file (repeatable)
  --base <ref>                 Git base ref: its policy and trusted signers judge the change
  --head <ref>                 Git head ref (default: HEAD)
  --skip-attested <path>       Signed gate-attestation@3 records: a file or a directory
${HOSTED_HELP_TEXT}
  --check <id>                 Filter to specific check ID(s) (repeatable)
  --file <path>                Explicit changed file path for rule matching (repeatable)
  --label <name>               Pull request label(s), comma-separated or repeatable
  --surface <name>             Surface tag(s), comma-separated or repeatable
  --cwd <dir>                  Repository directory (default: current directory)
  --format <text|json|github-matrix>  Output format (default: text)
  --json                       Shorthand for --format json
  --explain                    Show why each check runs, with the changed input paths
  --github-step-summary <path> Append a Markdown table to the step summary
  --github-output <path>       Write run-matrix, run-count, skipped-checks, sampled-checks and plan-sha
  --help, -h                   Show plan help`;

const matrix = (plan: GatesPlan): string =>
  JSON.stringify({
    include: plan.checks
      .filter((c) => c.decision === "run")
      .map((c) => ({ check: c.check_id, pack: c.pack, reason: c.reason, sampled: c.sampled })),
  });

function explanation(check: PlannedCheck): ReadonlyArray<string> {
  // A detail can name a file, and a file name must not start a log line of its own.
  const lines = [...(check.detail !== undefined ? [check.detail] : []), ...(check.changed_paths ?? []).map((p) => `changed: ${p}`)];
  return lines.map((line) => line.replace(/\p{Cc}+/gu, " "));
}

function text(plan: GatesPlan, explain: boolean): string {
  const skipped = plan.checks.filter((c) => c.decision === "skip").length;
  const lines = [`gates plan: ${plan.checks.length - skipped} to run, ${skipped} skipped (plan=${plan.plan_sha.slice(0, 12)})`];
  for (const check of plan.checks) {
    lines.push(`  [${check.decision === "skip" ? "SKIP" : "RUN"}] ${check.check_id} (${check.pack}) — ${check.reason}`);
    if (explain) lines.push(...explanation(check).map((line) => `         ${line}`));
  }
  return lines.join("\n");
}

const cell = (value: string): string => value.replace(/[\\`|<>[\]]/g, "\\$&").replace(/\s+/g, " ");

function summary(plan: GatesPlan): string {
  const lines = ["## Gates plan", "", "| Check | Decision | Reason |", "|---|---|---|"];
  for (const check of plan.checks) lines.push(`| ${cell(check.check_id)} | **${check.decision.toUpperCase()}** | ${check.reason} |`);
  lines.push("", "<details><summary>Why</summary>", "");
  for (const check of plan.checks) lines.push(...explanation(check).map((line) => `- ${cell(check.check_id)}: ${cell(line)}`));
  lines.push("", "</details>", "");
  return lines.join("\n");
}

export async function runPlan(args: PlanCliArgs, io: CliIo, cwd: string, env: Readonly<Record<string, string | undefined>>): Promise<number> {
  let policyPath = args.policyPath;
  if (policyPath === undefined && args.packs.length === 0 && existsSync(resolve(args.cwd, "gates.yaml"))) policyPath = "gates.yaml";
  const { cwd: repo, packs, checks, files, format, explain, githubOutput, githubStepSummary, command: _c, help: _h, policyPath: _p, apiUrl, token, tokenEnv, requireCache, ...rest } = args;
  const hosted = hostedOptions(args, env);
  const plan = await planGates({
    ...rest,
    cwd: repo,
    packs,
    checkFilter: checks,
    env,
    ...(hosted !== undefined ? { hosted } : {}),
    ...(files !== undefined ? { changedFiles: files } : {}),
    ...(policyPath !== undefined ? { policyPath } : {}),
  });
  for (const warning of plan.warnings) io.stderr(`warning: ${warning}`);
  if (githubStepSummary) appendFileSync(resolve(cwd, githubStepSummary), summary(plan), "utf8");
  if (githubOutput) {
    const ids = (keep: (c: PlannedCheck) => boolean): string => JSON.stringify(plan.checks.filter(keep).map((c) => c.check_id));
    const outputs = [
      `run-matrix=${matrix(plan)}`,
      `run-count=${plan.checks.filter((c) => c.decision === "run").length}`,
      `skipped-checks=${ids((c) => c.decision === "skip")}`,
      `sampled-checks=${ids((c) => c.sampled)}`,
      `plan-sha=${plan.plan_sha}`,
    ];
    appendFileSync(resolve(cwd, githubOutput), `${outputs.join("\n")}\n`, "utf8");
  }
  io.stdout(format === "json" ? JSON.stringify(plan, null, 2) : format === "github-matrix" ? matrix(plan) : text(plan, explain));
  // The matrix is read by a machine, so an explanation beside it goes to the log.
  if (format === "github-matrix" && explain) io.stderr(text(plan, true));
  return 0;
}
