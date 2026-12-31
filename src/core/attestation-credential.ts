/**
 * What travels beside a signature to show whose key made it: an OIDC token issued for that key, or a
 * Mandate that names it. A record with neither is signed by a key the verifier already pins.
 * Everything here is untrusted until `attestation-provenance.ts` verifies it.
 */

import { canonicalJson, sha256Base64Url } from "./canonical";
import { MAX_JWS_LENGTH, normalizeP256PublicJwk, type P256PublicJwk } from "./mandate-crypto";
import { MANDATE_OFFLINE_PROOF_VERSION } from "./mandate-verify";

export const OIDC_CREDENTIAL_KIND = "oidc-token@1" as const;
export const MANDATE_PROOF_MAX_CHARS = 16_384;

export type AttestationCredential =
  | { readonly kind: typeof OIDC_CREDENTIAL_KIND; readonly token: string; readonly jwk: P256PublicJwk }
  | { readonly kind: typeof MANDATE_OFFLINE_PROOF_VERSION; readonly proof: Readonly<Record<string, unknown>> };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Why `raw` is not a well-formed credential, or `null` when it is. */
export function credentialProblem(raw: unknown): string | null {
  if (!isRecord(raw)) return "signature.credential must be an object";
  const keys = Object.keys(raw).sort().join();
  if (raw.kind === OIDC_CREDENTIAL_KIND) {
    if (keys !== "jwk,kind,token") return "an OIDC credential holds exactly kind, token and jwk";
    if (typeof raw.token !== "string" || raw.token.length === 0 || raw.token.length > MAX_JWS_LENGTH) {
      return `the OIDC token must be 1 to ${MAX_JWS_LENGTH} characters`;
    }
    return normalizeP256PublicJwk(raw.jwk) === null ? "the credential's jwk must be a P-256 public key" : null;
  }
  if (raw.kind === MANDATE_OFFLINE_PROOF_VERSION) {
    if (keys !== "kind,proof" || !isRecord(raw.proof)) return "a Mandate credential holds exactly kind and proof";
    return canonicalJson(raw.proof).length > MANDATE_PROOF_MAX_CHARS ? `the Mandate proof exceeds ${MANDATE_PROOF_MAX_CHARS} characters` : null;
  }
  return "signature.credential.kind is unknown";
}

/** RFC 7638 thumbprint of a P-256 public key. */
export function jwkThumbprint(jwk: P256PublicJwk): Promise<string> {
  return sha256Base64Url(canonicalJson({ kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y }));
}

/** RFC 9278 name of a key. As an OIDC audience, it makes the token useless for any other key or service. */
export async function jwkThumbprintUri(jwk: P256PublicJwk): Promise<string> {
  return `urn:ietf:params:oauth:jwk-thumbprint:sha-256:${await jwkThumbprint(jwk)}`;
}
