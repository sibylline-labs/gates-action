/**
 * Verifies a GitHub Actions OIDC token with WebCrypto. The provider signs with RS256 only, so this
 * is the one place RSA is accepted, and only against a key set the caller pins.
 */

import { utf8Encode } from "./canonical";
import { parseCompactJws } from "./mandate-crypto";

const MIN_RSA_BITS = 2048;
export const CLOCK_SKEW_SECONDS = 60;

export type VerifyOidcResult =
  | { readonly ok: true; readonly claims: Readonly<Record<string, unknown>> }
  | { readonly ok: false; readonly code: "signature_invalid" | "signer_untrusted" | "expired"; readonly detail: string };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

async function importRsaKey(raw: unknown): Promise<CryptoKey | null> {
  if (!isRecord(raw) || raw.kty !== "RSA" || typeof raw.n !== "string" || typeof raw.e !== "string") return null;
  try {
    const jwk = { kty: "RSA", n: raw.n, e: raw.e };
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    return (key.algorithm as RsaHashedKeyAlgorithm).modulusLength >= MIN_RSA_BITS ? key : null;
  } catch {
    return null;
  }
}

export async function verifyOidcToken(
  token: string,
  options: {
    readonly jwks: unknown;
    readonly iss: string;
    readonly audience: string;
    /** Epoch seconds at which the token must be valid: when it was used, not when it is checked. */
    readonly at: number;
  },
): Promise<VerifyOidcResult> {
  const fail = (code: "signature_invalid" | "signer_untrusted" | "expired", detail: string): VerifyOidcResult => ({ ok: false, code, detail });
  const parsed = parseCompactJws(token);
  if (parsed === null || parsed.header.alg !== "RS256" || !parsed.header.kid) return fail("signature_invalid", "The OIDC token is not an RS256 JWS");
  const { kid } = parsed.header;
  const keys = isRecord(options.jwks) && Array.isArray(options.jwks.keys) ? options.jwks.keys : [];
  const key = await importRsaKey(keys.find((k) => isRecord(k) && k.kid === kid));
  if (key === null) return fail("signer_untrusted", "The OIDC token's key is not in the pinned key set");
  const signed = utf8Encode(`${parsed.headerSegment}.${parsed.payloadSegment}`);
  if (!(await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, parsed.signature, signed))) {
    return fail("signature_invalid", "The OIDC token's signature is wrong");
  }
  const claims = parsed.payload;
  if (claims.iss !== options.iss) return fail("signer_untrusted", "The OIDC token comes from another issuer");
  if (claims.aud !== options.audience) return fail("signer_untrusted", "The OIDC token was not issued for this signing key");
  const { iat, exp } = claims;
  if (typeof iat !== "number" || typeof exp !== "number" || !Number.isInteger(iat) || !Number.isInteger(exp)) {
    return fail("signature_invalid", "The OIDC token has no usable times");
  }
  if (options.at < iat - CLOCK_SKEW_SECONDS || options.at >= exp) return fail("expired", "The OIDC token was not valid when the record was signed");
  return { ok: true, claims };
}
