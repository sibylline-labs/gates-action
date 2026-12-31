/** Signs `gate-attestation@3` records as compact ES256 JWS with a WebCrypto key. */

import { jwkThumbprint, jwkThumbprintUri, OIDC_CREDENTIAL_KIND, type AttestationCredential } from "./attestation-credential";
import { ATTESTATION_JWS_TYP, ATTESTATION_MAX_CHARS, attestationClaims, type GateAttestationV3, type RunnerClass, type UnsignedGateAttestationV3 } from "./attestation-v3";
import type { MandateProofRef } from "./attestation";
import { base64UrlEncode, canonicalJson, utf8Encode } from "./canonical";
import { GatesError } from "./errors";
import { MAX_JWS_LENGTH, normalizeP256PublicJwk, parseCompactJws, type P256PublicJwk } from "./mandate-crypto";
import { MANDATE_OFFLINE_PROOF_VERSION, verifyMandateOfflineProof } from "./mandate-verify";

const ES256 = { name: "ECDSA", namedCurve: "P-256" } as const;

export interface SigningKey {
  readonly privateKey: CryptoKey;
  readonly jwk: P256PublicJwk;
  readonly kid: string;
}

/** What a signature will claim. A verifier checks each claim against the credential and its own pins. */
export interface AttestationSigner {
  readonly privateKey: CryptoKey;
  readonly kid: string;
  readonly iss: string;
  readonly runner_class: RunnerClass;
  readonly org_id?: string;
  readonly demeter_run_id?: string;
  readonly mandate_proof?: MandateProofRef;
  readonly credential?: AttestationCredential;
}

/** A key that lives only in this process: WebCrypto will not export its private half. */
export async function createSigningKey(): Promise<SigningKey> {
  const pair = (await crypto.subtle.generateKey(ES256, false, ["sign", "verify"])) as CryptoKeyPair;
  const jwk = normalizeP256PublicJwk(await crypto.subtle.exportKey("jwk", pair.publicKey));
  if (jwk === null) throw new GatesError("signature_invalid", "WebCrypto returned no P-256 public key");
  return { privateKey: pair.privateKey, jwk, kid: await jwkThumbprint(jwk) };
}

/** Import a P-256 private JWK, such as the key a Mandate was delegated to. Errors never repeat it. */
export async function importSigningKey(raw: unknown): Promise<SigningKey> {
  const { kty, crv, x, y, d } = (raw ?? {}) as Record<string, unknown>;
  const jwk = normalizeP256PublicJwk({ kty, crv, x, y });
  if (jwk === null || typeof d !== "string") throw new GatesError("signature_invalid", "The signing key must be a P-256 private JWK");
  let privateKey: CryptoKey;
  try {
    privateKey = await crypto.subtle.importKey("jwk", { ...jwk, d }, ES256, false, ["sign"]);
  } catch {
    throw new GatesError("signature_invalid", "The signing key could not be imported");
  }
  return { privateKey, jwk, kid: await jwkThumbprint(jwk) };
}

/** Tier-B: `token` must have been requested with `jwkThumbprintUri(key.jwk)` as its audience. */
export function oidcSigner(key: SigningKey, token: string): AttestationSigner {
  const iss = parseCompactJws(token)?.payload.iss;
  if (typeof iss !== "string") throw new GatesError("oidc_token_unavailable", "The OIDC token names no issuer");
  return { privateKey: key.privateKey, kid: key.kid, iss, runner_class: "tier-b:oidc-runner", credential: { kind: OIDC_CREDENTIAL_KIND, token, jwk: key.jwk } };
}

/** Tier-C, or Tier-B under an administrator's Mandate: `proof` must name `key` as its last holder. */
export async function mandateSigner(
  key: SigningKey,
  proof: Readonly<Record<string, unknown>>,
  options: { readonly tier?: "tier-b" | "tier-c"; readonly now?: number } = {},
): Promise<AttestationSigner> {
  // Whose root it is matters to the verifier. Here the result grants nothing, so any root will do.
  const res = await verifyMandateOfflineProof(proof, { allowUnenrolledRoot: true, ...(options.now !== undefined ? { now: options.now } : {}) });
  if (!res.ok) throw new GatesError("mandate_verification_failed", `Mandate refused (${res.code}): ${res.detail}`);
  if (res.holderKey?.x !== key.jwk.x || res.holderKey.y !== key.jwk.y) {
    throw new GatesError("mandate_verification_failed", "The Mandate was delegated to another key");
  }
  return {
    privateKey: key.privateKey,
    kid: key.kid,
    iss: await jwkThumbprintUri(res.rootKey),
    runner_class: options.tier === "tier-b" ? "tier-b:oidc-runner" : "tier-c:local-delegated",
    mandate_proof: { kind: MANDATE_OFFLINE_PROOF_VERSION, chain_digest: res.chainDigest, root_digest: res.rootDigest, scope: res.scopes[0]!, depth: res.depth },
    credential: { kind: MANDATE_OFFLINE_PROOF_VERSION, proof },
  };
}

export async function signAttestation(record: UnsignedGateAttestationV3, signer: AttestationSigner): Promise<GateAttestationV3> {
  const { privateKey, kid, mandate_proof, credential, ...identity } = signer;
  const claims = attestationClaims(record, {
    ...identity,
    ...(mandate_proof !== undefined ? { mandate_chain_digest: mandate_proof.chain_digest } : {}),
  });
  const segment = (value: unknown): string => base64UrlEncode(utf8Encode(canonicalJson(value)));
  const signed = `${segment({ alg: "ES256", typ: ATTESTATION_JWS_TYP, kid })}.${segment(claims)}`;
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, privateKey, utf8Encode(signed));
  const jws = `${signed}.${base64UrlEncode(new Uint8Array(sig))}`;
  if (jws.length > MAX_JWS_LENGTH) throw new GatesError("signature_invalid", `The signature exceeds ${MAX_JWS_LENGTH} characters`);
  const signedRecord: GateAttestationV3 = {
    ...record,
    signature: {
      alg: "ES256",
      jws,
      ...(mandate_proof !== undefined ? { mandate_proof } : {}),
      ...(credential !== undefined ? { credential } : {}),
    },
  };
  if (canonicalJson(signedRecord).length > ATTESTATION_MAX_CHARS) {
    throw new GatesError("attestation_invalid", `The signed record exceeds ${ATTESTATION_MAX_CHARS} characters: make the check print less`);
  }
  return signedRecord;
}
