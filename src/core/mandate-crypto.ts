/**
 * Pure WebCrypto ECDSA P-256 primitives for Mandate Spec v1 verification:
 * ASN.1 DER -> IEEE P1363 conversion, P-256 JWK normalization, RFC 7515 compact
 * ES256 JWS verification, and WebAuthn `webauthn.get` assertion verification.
 */

import { base64UrlDecode, hexEncode, sha256, utf8Decode, utf8Encode } from "./canonical";

export const MAX_JWS_LENGTH = 8192;

export interface P256PublicJwk {
  readonly kty: "EC";
  readonly crv: "P-256";
  readonly x: string;
  readonly y: string;
}

export interface CompactJwsHeader {
  readonly alg: string;
  readonly typ?: string;
  readonly kid?: string;
  /** Members this code does not know, kept so a caller can refuse them. */
  readonly [member: string]: unknown;
}

export interface ParsedCompactJws {
  readonly headerSegment: string;
  readonly payloadSegment: string;
  readonly header: CompactJwsHeader;
  readonly payload: Record<string, unknown>;
  readonly signature: Uint8Array<ArrayBuffer>;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const isAllZero = (bytes: Uint8Array): boolean => bytes.every((b) => b === 0);

function readDerInteger(der: Uint8Array, offset: number): { value: Uint8Array; next: number } | null {
  if (offset + 2 > der.length || der[offset] !== 0x02) return null;
  const len = der[offset + 1]!;
  if (len === 0 || (len & 0x80) !== 0) return null;
  const start = offset + 2;
  const end = start + len;
  if (end > der.length) return null;
  const raw = der.subarray(start, end);
  if ((raw[0]! & 0x80) !== 0) return null;
  if (raw.length > 1 && raw[0] === 0x00 && (raw[1]! & 0x80) === 0) return null;
  const trimmed = raw[0] === 0x00 ? raw.subarray(1) : raw;
  if (trimmed.length === 0 || trimmed.length > 32 || isAllZero(trimmed)) return null;
  return { value: trimmed, next: end };
}

function parseDerSignature(sig: Uint8Array): Uint8Array<ArrayBuffer> | null {
  if (sig.length < 8 || sig[0] !== 0x30) return null;
  const seqLen = sig[1]!;
  if ((seqLen & 0x80) !== 0 || 2 + seqLen !== sig.length) return null;
  const r = readDerInteger(sig, 2);
  if (r === null) return null;
  const s = readDerInteger(sig, r.next);
  if (s === null || s.next !== sig.length) return null;
  const out = new Uint8Array(new ArrayBuffer(64));
  out.set(r.value, 32 - r.value.length);
  out.set(s.value, 64 - s.value.length);
  return out;
}

/** DER is tried first, because a DER signature can also be 64 bytes long. Raw `r || s` counts only with `allowRawP1363`. */
export function derToP1363(sig: Uint8Array, allowRawP1363 = false): Uint8Array<ArrayBuffer> | null {
  const parsed = parseDerSignature(sig);
  if (parsed !== null || !allowRawP1363 || sig.length !== 64) return parsed;
  if (isAllZero(sig.subarray(0, 32)) || isAllZero(sig.subarray(32, 64))) return null;
  const copy = new Uint8Array(new ArrayBuffer(64));
  copy.set(sig);
  return copy;
}

export function normalizeP256PublicJwk(raw: unknown): P256PublicJwk | null {
  if (!isRecord(raw) || raw.kty !== "EC" || raw.crv !== "P-256") return null;
  if (raw.d !== undefined) return null;
  if (typeof raw.x !== "string" || typeof raw.y !== "string") return null;
  const xBytes = base64UrlDecode(raw.x);
  const yBytes = base64UrlDecode(raw.y);
  if (xBytes === null || yBytes === null || xBytes.length !== 32 || yBytes.length !== 32) return null;
  return { kty: "EC", crv: "P-256", x: raw.x, y: raw.y };
}

export async function importP256VerifyKey(raw: unknown): Promise<CryptoKey | null> {
  const jwk = normalizeP256PublicJwk(raw);
  if (jwk === null) return null;
  try {
    return await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  } catch {
    return null;
  }
}

export function parseCompactJws(raw: unknown, maxLength = MAX_JWS_LENGTH): ParsedCompactJws | null {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > maxLength) return null;
  const parts = raw.split(".");
  if (parts.length !== 3) return null;
  const [headerSegment, payloadSegment, signatureSegment] = parts as [string, string, string];
  if (!headerSegment || !payloadSegment || !signatureSegment) return null;
  const hBytes = base64UrlDecode(headerSegment);
  const pBytes = base64UrlDecode(payloadSegment);
  const signature = base64UrlDecode(signatureSegment);
  if (hBytes === null || pBytes === null || signature === null) return null;
  const hText = utf8Decode(hBytes);
  const pText = utf8Decode(pBytes);
  if (hText === null || pText === null) return null;
  let header: unknown;
  let payload: unknown;
  try {
    header = JSON.parse(hText);
    payload = JSON.parse(pText);
  } catch {
    return null;
  }
  if (!isRecord(header) || !isRecord(payload) || typeof header.alg !== "string") return null;
  // RFC 7515 section 4.1.11: a critical extension this code does not know must be refused.
  if (header.crit !== undefined) return null;
  if (header.typ !== undefined && typeof header.typ !== "string") return null;
  if (header.kid !== undefined && typeof header.kid !== "string") return null;
  return {
    headerSegment,
    payloadSegment,
    header: header as CompactJwsHeader,
    payload,
    signature,
  };
}

export async function verifyCompactEs256Jws(
  rawJws: unknown,
  publicKeyJwk: unknown,
  expectedTyp?: string,
): Promise<{ ok: true; header: CompactJwsHeader; payload: Record<string, unknown> } | { ok: false; code: string; detail: string }> {
  const parsed = parseCompactJws(rawJws);
  if (parsed === null) return { ok: false, code: "bad_jws", detail: "Malformed compact JWS" };
  if (parsed.header.alg !== "ES256") return { ok: false, code: "unsupported_alg", detail: "Expected alg=ES256" };
  if (expectedTyp !== undefined && parsed.header.typ !== expectedTyp) {
    return { ok: false, code: "unsupported_alg", detail: `Expected typ=${expectedTyp}` };
  }
  if (parsed.signature.length !== 64) return { ok: false, code: "invalid_signature", detail: "ES256 signature must be 64 bytes" };
  const key = await importP256VerifyKey(publicKeyJwk);
  if (key === null) return { ok: false, code: "invalid_public_key", detail: "Invalid P-256 public key" };
  try {
    const valid = await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      key,
      parsed.signature,
      utf8Encode(`${parsed.headerSegment}.${parsed.payloadSegment}`),
    );
    if (!valid) return { ok: false, code: "invalid_signature", detail: "ES256 JWS signature verification failed" };
  } catch {
    return { ok: false, code: "invalid_signature", detail: "ES256 verification error" };
  }
  return { ok: true, header: parsed.header, payload: parsed.payload };
}

export async function verifyWebAuthnAssertion(
  assertion: { authenticatorData: string; clientDataJSON: string; signature: string; rpId?: string },
  publicKeyJwk: unknown,
  options: { expectedChallenge: string; expectedRpId?: string; expectedOrigin?: string; allowRawP1363?: boolean },
): Promise<{ ok: true; origin: string } | { ok: false; code: string; detail: string }> {
  if (
    assertion.clientDataJSON.length === 0 ||
    assertion.clientDataJSON.length > MAX_JWS_LENGTH ||
    assertion.authenticatorData.length === 0 ||
    assertion.authenticatorData.length > MAX_JWS_LENGTH ||
    assertion.signature.length === 0 ||
    assertion.signature.length > MAX_JWS_LENGTH
  ) {
    return { ok: false, code: "invalid_structure", detail: "WebAuthn assertion field empty or exceeds 8192 bytes" };
  }
  const cdBytes = base64UrlDecode(assertion.clientDataJSON);
  if (cdBytes === null) return { ok: false, code: "invalid_client_data", detail: "Invalid base64url clientDataJSON" };
  const cdText = utf8Decode(cdBytes);
  if (cdText === null) return { ok: false, code: "invalid_client_data", detail: "Invalid UTF-8 clientDataJSON" };
  let cd: unknown;
  try {
    cd = JSON.parse(cdText);
  } catch {
    return { ok: false, code: "invalid_client_data", detail: "Malformed clientDataJSON" };
  }
  if (!isRecord(cd) || cd.type !== "webauthn.get") {
    return { ok: false, code: "invalid_client_data_type", detail: "Expected clientData.type=webauthn.get" };
  }
  if (cd.challenge !== options.expectedChallenge) {
    return { ok: false, code: "challenge_mismatch", detail: "WebAuthn challenge does not match root digest" };
  }
  if (typeof cd.origin !== "string" || cd.origin.length === 0) {
    return { ok: false, code: "invalid_client_data", detail: "Missing clientData.origin" };
  }
  if (options.expectedOrigin !== undefined && cd.origin !== options.expectedOrigin) {
    return { ok: false, code: "origin_mismatch", detail: `Origin mismatch (expected ${options.expectedOrigin})` };
  }
  const authData = base64UrlDecode(assertion.authenticatorData);
  if (authData === null || authData.length < 37) {
    return { ok: false, code: "invalid_authenticator_data", detail: "Malformed authenticatorData" };
  }
  const flags = authData[32]!;
  if ((flags & 0x01) === 0) return { ok: false, code: "user_presence_required", detail: "WebAuthn UP flag unset" };
  if ((flags & 0x04) === 0) return { ok: false, code: "user_verification_required", detail: "WebAuthn UV flag unset" };
  const rp = options.expectedRpId ?? assertion.rpId;
  if (rp !== undefined && hexEncode(authData.subarray(0, 32)) !== hexEncode(await sha256(rp))) {
    return { ok: false, code: "rp_id_mismatch", detail: "rpIdHash mismatch" };
  }
  const key = await importP256VerifyKey(publicKeyJwk);
  if (key === null) return { ok: false, code: "invalid_public_key", detail: "Invalid root P-256 public key" };
  const rawSig = base64UrlDecode(assertion.signature);
  const sigP1363 = rawSig === null ? null : derToP1363(rawSig, options.allowRawP1363);
  if (sigP1363 === null) return { ok: false, code: "invalid_signature", detail: "Invalid ECDSA signature encoding" };
  const cdHash = await sha256(cdBytes);
  const signed = new Uint8Array(new ArrayBuffer(authData.length + cdHash.length));
  signed.set(authData, 0);
  signed.set(cdHash, authData.length);
  try {
    const ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, sigP1363, signed);
    if (!ok) return { ok: false, code: "invalid_signature", detail: "WebAuthn ECDSA verification failed" };
  } catch {
    return { ok: false, code: "invalid_signature", detail: "WebAuthn ECDSA verification error" };
  }
  return { ok: true, origin: cd.origin };
}
