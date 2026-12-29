/**
 * `dst-coverage/obligations-covered`: every `pragma-dst-obligation@1` obligation must be covered by a
 * `dst-attestation@1` result: id present, `seedsRun >= minSeedsCi`, `status === "pass"`, and the
 * attestation bound to the expected head commit. Any gap, and any unreadable input, fails closed.
 */

import type { AttestationDiagnostic } from "../../core/attestation";
import type { CheckExecutionResult, CheckRunContext } from "../../runner/types";
import { loadAttestation, loadObligations } from "./input";

const DEFAULT_OBLIGATIONS_PATH = "dst/obligations.json";
const DEFAULT_ATTESTATION_PATH = "dst/attestation.json";

const str = (v: unknown, fallback: string): string => (typeof v === "string" && v.length > 0 ? v : fallback);

function fail(summary: string, diagnostics: ReadonlyArray<AttestationDiagnostic>): CheckExecutionResult {
  return { verdict: "fail", evidence: { kind: "check-output", summary, diagnostics: [...diagnostics] } };
}

export function runObligationsCoveredCheck(
  config: Readonly<Record<string, unknown>>,
  ctx: CheckRunContext,
): CheckExecutionResult {
  const obligationsPath = str(config.obligations, DEFAULT_OBLIGATIONS_PATH);
  const attestationPath = str(config.attestation, DEFAULT_ATTESTATION_PATH);
  const expectedSha = str(config.expected_sha, ctx.subjectSha).toLowerCase();

  const obligations = loadObligations(ctx.cwd, obligationsPath);
  if (!obligations.ok) {
    return fail("obligations-covered: cannot verify (fail closed)", [
      { code: "dst-input-unreadable", severity: "error", path: obligationsPath, message: obligations.reason },
    ]);
  }
  const attestation = loadAttestation(ctx.cwd, attestationPath);
  if (!attestation.ok) {
    return fail("obligations-covered: cannot verify (fail closed)", [
      { code: "dst-input-unreadable", severity: "error", path: attestationPath, message: attestation.reason },
    ]);
  }

  const diagnostics: AttestationDiagnostic[] = [];
  if (obligations.value.length > 0 && attestation.value.commitSha.toLowerCase() !== expectedSha) {
    diagnostics.push({
      code: "dst-commit-mismatch",
      severity: "error",
      path: attestationPath,
      message: `Attestation is bound to commit ${attestation.value.commitSha}, expected ${expectedSha}: the run is stale`,
    });
  }
  for (const o of obligations.value) {
    const results = attestation.value.results.filter((r) => r.obligationId === o.obligationId);
    if (results.length === 0) {
      diagnostics.push({
        code: "dst-obligation-missing",
        severity: "error",
        path: attestationPath,
        message: `No attestation result for obligation ${o.obligationId}`,
      });
      continue;
    }
    for (const r of results) {
      if (typeof r.seedsRun !== "number" || !Number.isInteger(r.seedsRun) || r.seedsRun < o.minSeedsCi) {
        diagnostics.push({
          code: "dst-seeds-insufficient",
          severity: "error",
          path: attestationPath,
          message: `Obligation ${o.obligationId} ran ${String(r.seedsRun)} seed(s), minimum ${o.minSeedsCi}`,
        });
      }
      if (r.status !== "pass") {
        diagnostics.push({
          code: "dst-status-not-pass",
          severity: "error",
          path: attestationPath,
          message: `Obligation ${o.obligationId} reported status ${JSON.stringify(r.status)}, expected "pass"`,
        });
      }
    }
  }

  const passed = diagnostics.length === 0;
  return {
    verdict: passed ? "pass" : "fail",
    evidence: {
      kind: "check-output",
      summary: passed
        ? `obligations-covered: ${obligations.value.length} obligation(s) covered`
        : `obligations-covered: ${diagnostics.length} finding(s) across ${obligations.value.length} obligation(s)`,
      details: { obligations: obligations.value.length, findings: diagnostics.length },
      ...(passed ? {} : { diagnostics }),
    },
  };
}
