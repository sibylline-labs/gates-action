/**
 * `mandate-verify` check kind executor (`check-pack@1`).
 * Supports Tier 1 offline `mandate-proof@1` bundles and Tier 2 `MandateStamp` + JWKS.
 */

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { MandateVerifyCheckDefinition } from "../core/check-pack";
import {
  MANDATE_OFFLINE_PROOF_VERSION,
  verifyMandateOfflineProof,
  verifyMandateStamp,
} from "../core/mandate-verify";
import { readTrustFile } from "./trust-file";
import type { CheckExecutionResult, CheckRunContext } from "./types";

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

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

  // Tier 2 MandateStamp (when jwks_path is set or document looks like a stamp)
  if (check.jwks_path !== undefined || (isRecord(doc) && typeof doc.attestation === "string" && doc.version === undefined)) {
    const jwksRes = check.jwks_path !== undefined ? readTrustFile(check.jwks_path, ctx) : { ok: true as const, data: null };
    if (!jwksRes.ok) {
      return {
        verdict: "fail",
        evidence: {
          kind: "mandate-verify",
          summary: jwksRes.error,
          diagnostics: [{ code: "mandate_verification_failed", severity: "error", message: jwksRes.error }],
        },
      };
    }
    const stampCheck = await verifyMandateStamp(doc, jwksRes.data, {
      ...(check.required_scope !== undefined ? { requiredScope: check.required_scope } : {}),
      ...(check.expected_org_id !== undefined ? { expectedOrgId: check.expected_org_id } : {}),
      ...(check.expected_issuer !== undefined ? { expectedIssuer: check.expected_issuer } : {}),
    });
    if (!stampCheck.verified) {
      return {
        verdict: "fail",
        evidence: {
          kind: "mandate-verify",
          summary: `MandateStamp rejected (${stampCheck.reason})`,
          diagnostics: [{ code: "mandate_verification_failed", severity: "error", message: `Stamp verification failed: ${stampCheck.reason}` }],
        },
      };
    }
    return {
      verdict: "pass",
      mandateProof: {
        kind: "mandate-stamp@1",
        chain_digest: stampCheck.chain_digest,
        scope: stampCheck.scope,
        kid: stampCheck.kid,
        ...(stampCheck.iss !== undefined ? { issuer: stampCheck.iss } : {}),
      },
      evidence: {
        kind: "mandate-verify",
        summary: `Verified MandateStamp (kid=${stampCheck.kid})`,
        details: { kind: "mandate-stamp@1", kid: stampCheck.kid, chain_digest: stampCheck.chain_digest },
      },
    };
  }

  // Tier 1 Offline Proof
  const nowOverride = ctx.env.GATES_MANDATE_NOW !== undefined ? Number(ctx.env.GATES_MANDATE_NOW) : undefined;
  const offline = await verifyMandateOfflineProof(doc, {
    ...(check.required_scope !== undefined ? { requiredScope: check.required_scope } : {}),
    ...(check.expected_rp_id !== undefined ? { expectedRpId: check.expected_rp_id } : {}),
    ...(check.expected_origin !== undefined ? { expectedOrigin: check.expected_origin } : {}),
    ...(nowOverride !== undefined && Number.isFinite(nowOverride) ? { now: nowOverride } : {}),
  });
  if (!offline.ok) {
    return {
      verdict: "fail",
      evidence: {
        kind: "mandate-verify",
        summary: `Mandate proof rejected (${offline.code}): ${offline.detail}`,
        diagnostics: [{ code: "mandate_verification_failed", severity: "error", message: `${offline.code}: ${offline.detail}` }],
      },
    };
  }
  return {
    verdict: "pass",
    mandateProof: {
      kind: MANDATE_OFFLINE_PROOF_VERSION,
      chain_digest: offline.chainDigest,
      root_digest: offline.rootDigest,
      scope: offline.coveredBy ?? offline.scopes[0]!,
      depth: offline.depth,
    },
    evidence: {
      kind: "mandate-verify",
      summary: `Verified ${MANDATE_OFFLINE_PROOF_VERSION} (depth=${offline.depth})`,
      details: { depth: offline.depth, chain_digest: offline.chainDigest, root_digest: offline.rootDigest },
    },
  };
}
