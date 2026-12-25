/**
 * Verifies a Mandate against the trust its caller pinned: a key set, and for a
 * stamp an organisation. An offline proof carries its own root key, so it counts
 * only when the key set already lists that key.
 */

import type { MandateProofRef } from "../core/attestation";
import { normalizeP256PublicJwk } from "../core/mandate-crypto";
import { MANDATE_OFFLINE_PROOF_VERSION, verifyMandateOfflineProof, verifyMandateStamp } from "../core/mandate-verify";
import type { CheckRunContext } from "./types";

export interface MandatePins {
  readonly jwks: unknown;
  readonly orgId?: string;
  readonly issuer?: string;
}

export interface MandateTerms {
  readonly requiredScope?: string;
  readonly expectedRpId?: string;
  readonly expectedOrigin?: string;
}

export type PinnedMandate =
  | { readonly ok: true; readonly proof: MandateProofRef; readonly delegated: boolean }
  | { readonly ok: false; readonly code: "mandate_verification_failed" | "mandate_pin_missing"; readonly detail: string };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const rejected = (detail: string): PinnedMandate => ({ ok: false, code: "mandate_verification_failed", detail });

export async function verifyPinnedMandate(doc: unknown, pins: MandatePins, terms: MandateTerms, ctx: CheckRunContext): Promise<PinnedMandate> {
  if (isRecord(doc) && doc.version === MANDATE_OFFLINE_PROOF_VERSION) {
    const root = normalizeP256PublicJwk(isRecord(doc.root) ? doc.root.public_key_jwk : undefined);
    const keys = isRecord(pins.jwks) && Array.isArray(pins.jwks.keys) ? pins.jwks.keys.map(normalizeP256PublicJwk) : [];
    if (root === null || !keys.some((key) => key?.x === root.x && key.y === root.y)) {
      return rejected("Mandate proof rejected (untrusted_root): its root key is not in the pinned key set");
    }
    const now = ctx.env.GATES_MANDATE_NOW !== undefined ? Number(ctx.env.GATES_MANDATE_NOW) : undefined;
    const res = await verifyMandateOfflineProof(doc, { ...terms, ...(now !== undefined && Number.isFinite(now) ? { now } : {}) });
    if (!res.ok) return rejected(`Mandate proof rejected (${res.code}): ${res.detail}`);
    const proof = { chain_digest: res.chainDigest, root_digest: res.rootDigest, scope: res.coveredBy ?? res.scopes[0]!, depth: res.depth };
    return { ok: true, proof: { kind: MANDATE_OFFLINE_PROOF_VERSION, ...proof }, delegated: res.depth > 0 };
  }

  const stamp = await verifyMandateStamp(doc, pins.jwks, {
    ...(terms.requiredScope !== undefined ? { requiredScope: terms.requiredScope } : {}),
    ...(pins.orgId !== undefined ? { expectedOrgId: pins.orgId } : {}),
    ...(pins.issuer !== undefined ? { expectedIssuer: pins.issuer } : {}),
  });
  if (!stamp.verified) return rejected(`MandateStamp rejected (${stamp.reason})`);
  // One issuer key set signs for many organisations, so a stamp counts only under a pinned organisation.
  if (pins.orgId === undefined) {
    const detail = "No organisation is pinned for this MandateStamp: set receipts.expected_org_id in the policy, or expected_org_id on the rule or check";
    return { ok: false, code: "mandate_pin_missing", detail };
  }
  return {
    ok: true,
    proof: { kind: "mandate-stamp@1", chain_digest: stamp.chain_digest, scope: stamp.scope, kid: stamp.kid, ...(stamp.iss !== undefined ? { issuer: stamp.iss } : {}) },
    // A verified stamp's `id` and `root_id` are signed claims; they are equal only for a Mandate nobody delegated.
    delegated: isRecord(doc) && doc.id !== doc.root_id,
  };
}
