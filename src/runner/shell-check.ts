/**
 * `shell` check kind executor (`check-pack@1`).
 */

import { resolve } from "node:path";
import type { ShellCheckDefinition } from "../core/check-pack";
import { buildCleanEnv, runCommand } from "./exec";
import type { CheckExecutionResult, CheckRunContext } from "./types";

function selectEnv(
  source: Readonly<Record<string, string | undefined>>,
  allowlist: ReadonlyArray<string> | undefined,
): Record<string, string | undefined> {
  if (allowlist === undefined) return { ...source };
  const out = buildCleanEnv(source, source.HOME ?? "/tmp");
  for (const key of allowlist) {
    const val = source[key];
    if (val !== undefined) out[key] = val;
  }
  return out;
}

export function runShellCheck(
  check: ShellCheckDefinition,
  ctx: CheckRunContext,
): CheckExecutionResult {
  const cwd = check.cwd !== undefined ? resolve(ctx.cwd, check.cwd) : ctx.cwd;
  const argv: ReadonlyArray<string> =
    check.command !== undefined
      ? check.command
      : ["bash", "-euo", "pipefail", "-c", check.run!];

  const env = selectEnv(ctx.env, check.env_allowlist);
  const res = runCommand(argv, {
    cwd,
    env,
    ...(check.timeout_ms !== undefined ? { timeoutMs: check.timeout_ms } : {}),
  });

  if (res.timedOut) {
    return {
      verdict: "fail",
      evidence: {
        kind: "check-output",
        summary: `Shell check timed out after ${check.timeout_ms ?? 120_000}ms`,
        diagnostics: [{ code: "check_timeout", severity: "error", message: "Command exceeded timeout" }],
        ...(res.stdout.length > 0 ? { stdout: res.stdout } : {}),
        ...(res.stderr.length > 0 ? { stderr: res.stderr } : {}),
      },
    };
  }

  if (res.notFound) {
    return {
      verdict: "fail",
      evidence: {
        kind: "check-output",
        summary: `Executable not found: ${argv[0] ?? ""}`,
        diagnostics: [{ code: "check_failed", severity: "error", message: `Command "${argv[0] ?? ""}" not found on PATH` }],
      },
    };
  }

  const passed = res.status === 0;
  return {
    verdict: passed ? "pass" : "fail",
    evidence: {
      kind: "check-output",
      summary: passed ? "Shell check exited 0" : `Shell check exited ${res.status}`,
      details: { exit_code: res.status },
      ...(passed ? {} : { diagnostics: [{ code: "check_failed", severity: "error", message: `Exited with status ${res.status}` }] }),
      ...(res.stdout.length > 0 ? { stdout: res.stdout } : {}),
      ...(res.stderr.length > 0 ? { stderr: res.stderr } : {}),
    },
  };
}
