/**
 * Test-only authorities and a stand-in for a hosted attestation cache.
 *
 * Every signature is real, so the production verifier runs unchanged. What is fake is the authority:
 * anyone can make one of these issuers. `rules/no-test-imports.yml` keeps this out of `src/`.
 */

import { jwkThumbprintUri } from "../../src/core/attestation-credential";
import type { AttestationTrust, PinnedWorkflow } from "../../src/core/attestation-provenance";
import { createSigningKey, mandateSigner, oidcSigner, type AttestationSigner, type SigningKey } from "../../src/core/attestation-sign";
import type { GateAttestationV3 } from "../../src/core/attestation-v3";
import { base64UrlEncode, canonicalJson, sha256, sha256Base64Url, utf8Encode } from "../../src/core/canonical";
import type { CheckAddress } from "../../src/runner/check-address";
import { p1363ToDer } from "../fixtures/der";

const segment = (value: unknown): string => base64UrlEncode(utf8Encode(canonicalJson(value)));
const ES256 = { name: "ECDSA", hash: "SHA-256" } as const;

export async function es256Jws(key: SigningKey, header: Record<string, unknown>, payload: unknown): Promise<string> {
  const signed = `${segment({ alg: "ES256", ...header })}.${segment(payload)}`;
  return `${signed}.${base64UrlEncode(new Uint8Array(await crypto.subtle.sign(ES256, key.privateKey, utf8Encode(signed))))}`;
}

/** Tier-A: one issuer key set that signs for many organisations. */
export class FakeIssuer {
  static readonly ISS = "https://issuer.example";
  private constructor(readonly key: SigningKey) {}
  static async create(): Promise<FakeIssuer> {
    return new FakeIssuer(await createSigningKey());
  }
  get trust(): AttestationTrust {
    return { org_id: "org_a", issuer: { iss: FakeIssuer.ISS, jwks: { keys: [{ ...this.key.jwk, kid: this.key.kid }] } } };
  }
  signer(overrides: Partial<AttestationSigner> = {}): AttestationSigner {
    const { privateKey, kid } = this.key;
    return { privateKey, kid, iss: FakeIssuer.ISS, runner_class: "tier-a:hermetic-sandbox", org_id: "org_a", demeter_run_id: "run_1", ...overrides };
  }
}

/** Tier-B: an RS256 identity provider with the claims a GitHub Actions token carries. */
export class FakeOidcProvider {
  static readonly ISS = "https://token.example";
  static readonly WORKFLOW: PinnedWorkflow = {
    repository: "acme/repo",
    job_workflow_ref: "acme/repo/.github/workflows/attest.yml@refs/heads/main",
  };
  private constructor(
    private readonly key: CryptoKey,
    private readonly jwk: JsonWebKey,
  ) {}
  static async create(): Promise<FakeOidcProvider> {
    const algorithm = { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" };
    const pair = (await crypto.subtle.generateKey(algorithm, false, ["sign", "verify"])) as CryptoKeyPair;
    return new FakeOidcProvider(pair.privateKey, await crypto.subtle.exportKey("jwk", pair.publicKey));
  }
  trust(workflows: ReadonlyArray<PinnedWorkflow> = [FakeOidcProvider.WORKFLOW]): AttestationTrust {
    return { oidc: { iss: FakeOidcProvider.ISS, jwks: { keys: [{ ...this.jwk, kid: "rsa-1" }] }, workflows } };
  }
  async token(key: SigningKey, now: number, claims: Record<string, unknown>): Promise<string> {
    const payload = {
      ...FakeOidcProvider.WORKFLOW,
      iss: FakeOidcProvider.ISS,
      aud: await jwkThumbprintUri(key.jwk),
      ref: "refs/heads/main",
      ref_protected: "true",
      event_name: "push",
      nbf: now - 300,
      iat: now,
      exp: now + 300,
      ...claims,
    };
    const signed = `${segment({ alg: "RS256", typ: "JWT", kid: "rsa-1" })}.${segment(payload)}`;
    return `${signed}.${base64UrlEncode(new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", this.key, utf8Encode(signed))))}`;
  }
  /** `sha` is the commit the run was for. */
  async signer(now: number, claims: Record<string, unknown> & { readonly sha: string }): Promise<AttestationSigner> {
    const key = await createSigningKey();
    return oidcSigner(key, await this.token(key, now, claims));
  }
}

export interface MandateOptions {
  readonly scope?: string;
  readonly iat: number;
  readonly lifetime?: number;
}

/** Tier-C: a person's passkey that delegates `ci:attest` to a signing key. */
export class FakePasskey {
  private constructor(readonly key: SigningKey) {}
  static async create(): Promise<FakePasskey> {
    return new FakePasskey(await createSigningKey());
  }
  trust(extra: Partial<NonNullable<AttestationTrust["mandate"]>> = {}): AttestationTrust {
    return { mandate: { repository: "acme/repo", enrolledRootKeys: [this.key.jwk], expectedRpId: "gates.example", ...extra } };
  }
  async proof(holder: SigningKey, options: MandateOptions): Promise<Record<string, unknown>> {
    const { iat, lifetime = 3600, scope = "sr:us:mandate:ci:attest?repo=acme/repo&pack=fixture:1&tier=tier-c" } = options;
    const middle = await createSigningKey();
    const terms = { iat, exp: iat + lifetime, max_uses: 100, scopes: [scope] };
    const request = { ...terms, request_id: "req_1", max_depth: 1, cnf: { jwk: middle.jwk } };
    const challenge = await sha256Base64Url(canonicalJson(request));
    const clientData = utf8Encode(JSON.stringify({ type: "webauthn.get", challenge, origin: "https://gates.example" }));
    const authData = new Uint8Array(37);
    authData.set(await sha256("gates.example"), 0);
    authData[32] = 0x05; // user present and verified
    const signed = new Uint8Array([...authData, ...(await sha256(clientData))]);
    const signature = new Uint8Array(await crypto.subtle.sign(ES256, this.key.privateKey, signed));
    const link = { ...terms, parent_digest: challenge, max_depth: 0, cnf: { jwk: holder.jwk } };
    return {
      version: "mandate-proof@1",
      root: {
        request,
        public_key_jwk: this.key.jwk,
        webauthn: {
          rpId: "gates.example",
          credentialId: "cred-1",
          authenticatorData: base64UrlEncode(authData),
          clientDataJSON: base64UrlEncode(clientData),
          signature: base64UrlEncode(p1363ToDer(signature)),
        },
      },
      links: [await es256Jws(middle, { typ: "mandate-link+jws" }, link)],
    };
  }
  async signer(options: MandateOptions, tier: "tier-b" | "tier-c" = "tier-c"): Promise<AttestationSigner> {
    const holder = await createSigningKey();
    return mandateSigner(holder, await this.proof(holder, options), { tier, now: options.iat });
  }
}

type StoreKey = Pick<CheckAddress, "inputs_sha" | "env_digest"> & { readonly check_id: string };

/** In-memory cache with the hosted lookup's key: check, inputs and environment, never the commit. */
export class FakeAttestationStore {
  private readonly records = new Map<string, GateAttestationV3>();

  private static key(t: StoreKey): string {
    return canonicalJson([t.check_id, t.inputs_sha, t.env_digest]);
  }

  put(record: GateAttestationV3): void {
    this.records.set(FakeAttestationStore.key(record), record);
  }

  lookup(target: StoreKey): GateAttestationV3 | undefined {
    return this.records.get(FakeAttestationStore.key(target));
  }
}
