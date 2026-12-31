/**
 * `security-surface/ci-unreviewed-tag-deploy` and `security-surface/ci-unprotected-secret-workflow`:
 * static checks over `.github/workflows/*.{yml,yaml}`.
 */

import type { AttestationDiagnostic } from "../../core/attestation";
import type { CheckExecutionResult, CheckRunContext } from "../../runner/types";
import { scanWorkflows, type WorkflowFacts } from "./workflows";

type FactsRule = (facts: WorkflowFacts) => ReadonlyArray<AttestationDiagnostic>;

function runWorkflowCheck(label: string, ctx: CheckRunContext, rule: FactsRule): CheckExecutionResult {
  const { dirExists, scans } = scanWorkflows(ctx.cwd);
  if (!dirExists) {
    return {
      verdict: "pass",
      evidence: { kind: "check-output", summary: `${label}: no .github/workflows directory`, details: { workflows: 0 } },
    };
  }
  const diagnostics: AttestationDiagnostic[] = [];
  for (const scan of scans) {
    if (!scan.ok) {
      diagnostics.push({
        code: "ci-workflow-unparseable",
        severity: "error",
        path: scan.file,
        message: `Cannot verify workflow (fail closed): ${scan.reason}`,
      });
      continue;
    }
    diagnostics.push(...rule(scan.facts));
  }
  const passed = diagnostics.length === 0;
  return {
    verdict: passed ? "pass" : "fail",
    evidence: {
      kind: "check-output",
      summary: passed
        ? `${label}: ${scans.length} workflow(s) clean`
        : `${label}: ${diagnostics.length} finding(s) across ${scans.length} workflow(s)`,
      details: { workflows: scans.length, findings: diagnostics.length },
      ...(passed ? {} : { diagnostics }),
    },
  };
}

const tagDeployRule: FactsRule = (f) => {
  if (!f.pushTags) return [];
  const missingGate = f.jobs.filter((j) => j.deploys && !j.hasEnvironment).map((j) => j.id);
  const deploys = f.jobs.some((j) => j.deploys);
  if (!deploys || (missingGate.length === 0 && f.hasAncestryCheck)) return [];
  const gaps = [
    ...(missingGate.length > 0 ? [`no protected 'environment:' on job(s) ${missingGate.join(", ")}`] : []),
    ...(f.hasAncestryCheck ? [] : ["no main-ancestry check (e.g. 'git merge-base --is-ancestor HEAD origin/main')"]),
  ];
  return [
    {
      code: "ci-unreviewed-tag-deploy",
      severity: "error",
      path: f.file,
      message: `Workflow deploys on tag push but has ${gaps.join(" and ")}: a pushed tag on an unreviewed commit reaches production`,
    },
  ];
};

const secretWorkflowRule: FactsRule = (f) => {
  if (!f.unguardedBranchTrigger) return [];
  const exposed = f.jobs.filter((j) => !j.hasEnvironment && (j.readsSecrets || f.workflowReadsSecrets)).map((j) => j.id);
  if (exposed.length === 0) return [];
  return [
    {
      code: "ci-unprotected-secret-workflow",
      severity: "error",
      path: f.file,
      message: `Job(s) ${exposed.join(", ")} read secrets on arbitrary branch push or pull_request without a protected 'environment:' gate`,
    },
  ];
};

export function runCiUnreviewedTagDeployCheck(
  _config: Readonly<Record<string, unknown>>,
  ctx: CheckRunContext,
): CheckExecutionResult {
  return runWorkflowCheck("ci-unreviewed-tag-deploy", ctx, tagDeployRule);
}

export function runCiUnprotectedSecretWorkflowCheck(
  _config: Readonly<Record<string, unknown>>,
  ctx: CheckRunContext,
): CheckExecutionResult {
  return runWorkflowCheck("ci-unprotected-secret-workflow", ctx, secretWorkflowRule);
}
