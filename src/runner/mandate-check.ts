/**
 * `mandate-verify` check kind executor (`check-pack@1`).
 * Loads a Tier 1 offline `mandate-proof@1` bundle or a Tier 2 `MandateStamp` and
 * verifies it against the pinned key set, which is required for both.
 */

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { MandateVerifyCheckDefinition } from "../core/check-pack";
import { verifyPinnedMandate } from "./pinned-mandate";
import { readTrustFile } from "./trust-file";
import type { CheckExecutionResult, CheckRunContext } from "./types";

function loadJsonFromPath(path: string): { ok: true; data: unknown } | { ok: false; error: string } {
  if (!existsSync(path)) return { ok: false, error: `File not found: ${path}` };
  try {
    return { ok: true, data: JSON.parse(readFileSync(path, "utf8")) as unknown };
  } catch {
    return { ok: false, error: `Invalid JSON in ${path}` };
  }
}

export async function runMandateVerifyCheck(
  check: MandateVerifyCheckDefinition,
  ctx: CheckRunContext,
): Promise<CheckExecutionResult> {
  let doc: unknown;
  const proofPath = check.proof_path ?? ctx.mandateProofPath;

  if (proofPath !== undefined) {
    const loaded = loadJsonFromPath(resolve(ctx.cwd, proofPath));
    if (!loaded.ok) {
      return {
        verdict: "fail",
        evidence: {
          kind: "mandate-verify",
          summary: loaded.error,
          diagnostics: [{ code: "mandate_proof_missing", severity: "error", message: loaded.error }],
        },
      };
    }
    doc = loaded.data;
  } else if (check.proof_env !== undefined) {
    const rawEnv = ctx.env[check.proof_env];
    if (rawEnv === undefined || rawEnv.trim().length === 0) {
      return {
        verdict: "fail",
        evidence: {
          kind: "mandate-verify",
          summary: `Missing mandate proof in env ${check.proof_env}`,
          diagnostics: [{ code: "mandate_proof_missing", severity: "error", message: `Environment variable ${check.proof_env} is unset` }],
        },
      };
    }
    try {
      doc = JSON.parse(rawEnv) as unknown;
    } catch {
      return {
        verdict: "fail",
        evidence: {
          kind: "mandate-verify",
          summary: `Invalid JSON in env ${check.proof_env}`,
          diagnostics: [{ code: "mandate_verification_failed", severity: "error", message: "Malformed mandate proof JSON" }],
        },
      };
    }
  } else {
    return {
      verdict: "fail",
      evidence: {
        kind: "mandate-verify",
        summary: "No mandate proof configured (supply --mandate-proof, proof_path, or proof_env)",
        diagnostics: [{ code: "mandate_proof_missing", severity: "error", message: "No mandate proof source supplied" }],
      },
    };
  }

  const defaults = ctx.receiptDefaults;
  const refuse = (code: "mandate_pin_missing" | "mandate_verification_failed", detail: string): CheckExecutionResult => ({
    verdict: "fail",
    evidence: { kind: "mandate-verify", summary: detail, diagnostics: [{ code, severity: "error", message: detail }] },
  });
  const jwksPath = check.jwks_path ?? defaults?.jwks_path;
  if (jwksPath === undefined) {
    return refuse("mandate_pin_missing", "No trusted key set is pinned: set receipts.jwks_path in the policy, or jwks_path on the rule or check");
  }
  const jwks = readTrustFile(jwksPath, ctx);
  if (!jwks.ok) return refuse("mandate_verification_failed", jwks.error);

  const orgId = check.expected_org_id ?? defaults?.expected_org_id;
  const issuer = check.expected_issuer ?? defaults?.expected_issuer;
  const res = await verifyPinnedMandate(
    doc,
    { jwks: jwks.data, ...(orgId !== undefined ? { orgId } : {}), ...(issuer !== undefined ? { issuer } : {}) },
    {
      ...(check.required_scope !== undefined ? { requiredScope: check.required_scope } : {}),
      ...(check.expected_rp_id !== undefined ? { expectedRpId: check.expected_rp_id } : {}),
      ...(check.expected_origin !== undefined ? { expectedOrigin: check.expected_origin } : {}),
    },
    ctx,
  );
  if (!res.ok) return refuse(res.code, res.detail);
  const { proof } = res;
  return {
    verdict: "pass",
    mandateProof: proof,
    evidence: {
      kind: "mandate-verify",
      summary: proof.kid !== undefined ? `Verified MandateStamp (kid=${proof.kid})` : `Verified ${proof.kind} (depth=${proof.depth})`,
      details: { ...proof },
    },
  };
}
