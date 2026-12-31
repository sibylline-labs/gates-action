/**
 * Test-only stand-ins for an attestation signer and a hosted attestation cache.
 *
 * The signature is real ES256, so verifiers run unchanged. What is fake is the authority: anyone
 * can create a signer for any runner class. `rules/no-test-imports.yml` keeps this out of `src/`.
 */

import {
  ATTESTATION_JWS_TYP,
  attestationClaims,
  type GateAttestationV3,
  type RunnerClass,
  type UnsignedGateAttestationV3,
} from "../../src/core/attestation-v3";
import { base64UrlEncode, canonicalJson, sha256Base64Url, utf8Encode } from "../../src/core/canonical";
import type { P256PublicJwk } from "../../src/core/mandate-crypto";

/** What a verifier must already hold about a key. The tier comes from here, never from a record. */
export interface TrustedKey {
  readonly kid: string;
  readonly jwk: P256PublicJwk;
  readonly iss: string;
  readonly runner_class: RunnerClass;
}

export class FakeAttestationSigner {
  private constructor(
    private readonly key: CryptoKey,
    readonly trusted: TrustedKey,
  ) {}

  static async create(options: { readonly iss: string; readonly runner_class: RunnerClass }): Promise<FakeAttestationSigner> {
    const pair = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"])) as CryptoKeyPair;
    const pub = await crypto.subtle.exportKey("jwk", pair.publicKey);
    const jwk: P256PublicJwk = { kty: "EC", crv: "P-256", x: pub.x!, y: pub.y! };
    // Canonical JSON of exactly these four members is the RFC 7638 thumbprint input.
    const kid = await sha256Base64Url(canonicalJson(jwk));
    return new FakeAttestationSigner(pair.privateKey, { kid, jwk, ...options });
  }

  async sign(record: UnsignedGateAttestationV3): Promise<GateAttestationV3> {
    const { kid, iss, runner_class } = this.trusted;
    const segment = (value: unknown): string => base64UrlEncode(utf8Encode(canonicalJson(value)));
    const signed = `${segment({ alg: "ES256", typ: ATTESTATION_JWS_TYP, kid })}.${segment(attestationClaims(record, { iss, runner_class }))}`;
    const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, this.key, utf8Encode(signed));
    return { ...record, signature: { alg: "ES256", jws: `${signed}.${base64UrlEncode(new Uint8Array(sig))}` } };
  }
}

export interface AttestationTarget {
  readonly check_id: string;
  readonly inputs_sha: string;
  readonly env_digest: string;
}

/** In-memory cache with the hosted lookup's key: check, inputs and environment, never the commit. */
export class FakeAttestationStore {
  private readonly records = new Map<string, GateAttestationV3>();

  private static key(t: AttestationTarget): string {
    return canonicalJson([t.check_id, t.inputs_sha, t.env_digest]);
  }

  put(record: GateAttestationV3): void {
    this.records.set(FakeAttestationStore.key(record), record);
  }

  lookup(target: AttestationTarget): GateAttestationV3 | undefined {
    return this.records.get(FakeAttestationStore.key(target));
  }
}
