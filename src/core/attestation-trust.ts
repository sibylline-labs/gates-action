/**
 * The trust file a policy names in `attestation_trust`: which signers a verifier believes, and which
 * it has stopped believing. A misspelt key would silently trust less or revoke nothing, so it is refused.
 */

import type { AttestationTrust } from "./attestation-provenance";
import { GatesError } from "./errors";

export interface PinnedTrust {
  readonly trust: AttestationTrust;
  /** Record digests, Mandate chain or root digests, and issuers that no longer count. */
  readonly revoked: ReadonlySet<string>;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isText = (v: unknown): boolean => typeof v === "string" && v.length > 0;

const SHAPES: Readonly<Record<string, ReadonlyArray<string>>> = {
  issuer: ["iss", "jwks", "jwks_url"],
  oidc: ["iss", "jwks", "workflows"],
  mandate: ["repository", "enrolledRootKeys", "adminRootKeys", "expectedRpId", "expectedOrigin"],
};

export function parseAttestationTrust(raw: unknown): PinnedTrust {
  const refuse = (detail: string): never => {
    throw new GatesError("trust_invalid", `attestation_trust ${detail}`);
  };
  if (!isRecord(raw)) return refuse("must be a JSON object");
  const { org_id, revoked = [], ...parts } = raw;
  for (const [name, part] of Object.entries(parts)) {
    const keys = Object.hasOwn(SHAPES, name) ? SHAPES[name]! : refuse(`has an unknown key ${JSON.stringify(name)}`);
    if (!isRecord(part) || Object.keys(part).some((key) => !keys.includes(key))) refuse(`.${name} may hold only ${keys.join(", ")}`);
  }
  if (org_id !== undefined && !isText(org_id)) refuse(".org_id must be a string");
  if (!Array.isArray(revoked) || !revoked.every(isText)) refuse(".revoked must be a list of strings");
  const { issuer, oidc, mandate } = parts as Record<string, Record<string, unknown> | undefined>;
  if (issuer !== undefined && !isText(issuer.iss)) refuse(".issuer needs iss and jwks");
  if (issuer !== undefined && issuer.jwks_url !== undefined && (!isText(issuer.jwks_url) || issuer.jwks !== undefined)) {
    refuse(".issuer takes jwks or jwks_url, not both");
  }
  if (oidc !== undefined) {
    const pinned = (w: unknown): boolean => isRecord(w) && isText(w.repository) && isText(w.job_workflow_ref);
    if (!isText(oidc.iss) || !Array.isArray(oidc.workflows) || !oidc.workflows.every(pinned)) refuse(".oidc needs iss, jwks and pinned workflows");
  }
  if (mandate !== undefined && (!isText(mandate.repository) || !Array.isArray(mandate.enrolledRootKeys))) {
    refuse(".mandate needs repository and enrolledRootKeys");
  }
  return {
    trust: { ...parts, ...(org_id !== undefined ? { org_id } : {}) } as AttestationTrust,
    revoked: new Set(revoked as ReadonlyArray<string>),
  };
}
