/**
 * `ast-grep` check kind executor (`check-pack@1`).
 * Runs `ast-grep scan --json=stream` and maps structured findings into diagnostics.
 */

import type { AttestationDiagnostic } from "../core/attestation";
import type { AstGrepCheckDefinition } from "../core/check-pack";
import { runCommand } from "./exec";
import type { CheckExecutionResult, CheckRunContext } from "./types";

interface AstGrepFinding {
  readonly file?: string;
  readonly ruleId?: string;
  readonly severity?: string;
  readonly message?: string;
  readonly range?: { readonly start?: { readonly line?: number } };
}

function parseNdjsonFindings(stdout: string): Array<AttestationDiagnostic> {
  const diagnostics: Array<AttestationDiagnostic> = [];
  for (const rawLine of stdout.split("\n")) {
    const line = rawLine.trim();
    if (line.length === 0 || !line.startsWith("{")) continue;
    try {
      const item = JSON.parse(line) as AstGrepFinding;
      const sev =
        item.severity === "error"
          ? "error"
          : item.severity === "warning"
            ? "warning"
            : "info";
      diagnostics.push({
        code: item.ruleId ?? "ast_grep_finding",
        severity: sev,
        message: item.message ?? "ast-grep rule matched",
        ...(typeof item.file === "string" ? { path: item.file } : {}),
        ...(typeof item.range?.start?.line === "number" ? { line: item.range.start.line + 1 } : {}),
      });
    } catch {
      // ignore non-JSON progress lines
    }
  }
  return diagnostics;
}

export function runAstGrepCheck(
  check: AstGrepCheckDefinition,
  ctx: CheckRunContext,
): CheckExecutionResult {
  const argv: Array<string> = ["ast-grep", "scan"];
  if (check.config !== undefined) argv.push("-c", check.config);
  else if (check.rule !== undefined) argv.push("-r", check.rule);
  else if (check.inline_rules !== undefined) argv.push("--inline-rules", check.inline_rules);
  if (check.filter !== undefined) argv.push("--filter", check.filter);
  argv.push("--json=stream");
  if (check.paths !== undefined && check.paths.length > 0) {
    argv.push(...check.paths);
  } else {
    argv.push(".");
  }

  const res = runCommand(argv, {
    cwd: ctx.cwd,
    env: ctx.env,
    ...(check.timeout_ms !== undefined ? { timeoutMs: check.timeout_ms } : {}),
  });

  if (res.notFound) {
    return {
      verdict: "fail",
      evidence: {
        kind: "ast-grep",
        summary: "ast-grep binary not found on PATH",
        diagnostics: [{ code: "ast_grep_unavailable", severity: "error", message: "Install ast-grep to run ast-grep checks" }],
      },
    };
  }

  const diagnostics = parseNdjsonFindings(res.stdout);
  const errorCount = diagnostics.filter((d) => d.severity === "error").length;
  const passed = res.status === 0 && errorCount === 0;

  return {
    verdict: passed ? "pass" : "fail",
    evidence: {
      kind: "ast-grep",
      summary: passed
        ? `ast-grep scan clean (${diagnostics.length} non-blocking finding(s))`
        : `ast-grep reported ${errorCount > 0 ? `${errorCount} error(s)` : `exit code ${res.status}`}`,
      details: { exit_code: res.status, findings: diagnostics.length, errors: errorCount },
      ...(diagnostics.length > 0 ? { diagnostics } : {}),
      ...(!passed && res.stderr.length > 0 ? { stderr: res.stderr } : {}),
    },
  };
}
