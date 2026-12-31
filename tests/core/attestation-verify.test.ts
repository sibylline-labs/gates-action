import { beforeAll, describe, expect, test } from "bun:test";
import type { AttestationTrust } from "../../src/core/attestation-provenance";
import { importSigningKey, signAttestation, type AttestationSigner } from "../../src/core/attestation-sign";
import { ATTESTATION_JWS_TYP, attestationClaims, emitAttestationV3, formatUtcSeconds, type GateAttestationV3 } from "../../src/core/attestation-v3";
import { attestedSkip, isAttestedSkip, verifySignedAttestation, type VerifiedSignedAttestation } from "../../src/core/attestation-verify";
import { emitAttestation } from "../../src/core/attestation";
import { es256Jws, FakeIssuer, FakeOidcProvider, FakePasskey } from "../attested-ci/fakes";

const NOW = 1_800_000_000;
const HOUR = 3600;
const DAY = 24 * HOUR;
const SHA = "c".repeat(40);
const TARGET = { check_id: "unit/app", pack: "fixture@1", inputs_sha: "1".repeat(64), env_digest: "2".repeat(64), min_tier: "tier-c" } as const;

let issuer: FakeIssuer;
let provider: FakeOidcProvider;
let passkey: FakePasskey;

beforeAll(async () => {
  [issuer, provider, passkey] = await Promise.all([FakeIssuer.create(), FakeOidcProvider.create(), FakePasskey.create()]);
});

async function record(signer: AttestationSigner, options: { verdict?: "pass" | "fail"; lifetime?: number } = {}): Promise<GateAttestationV3> {
  const { min_tier: _tier, ...address } = TARGET;
  const unsigned = await emitAttestationV3({
    ...address,
    subject_sha: SHA,
    verdict: options.verdict ?? "pass",
    actor: "ci",
    evidence: { kind: "check-output", summary: "ok" },
    signed_at: formatUtcSeconds(NOW),
    expires_at: formatUtcSeconds(NOW + (options.lifetime ?? HOUR)),
  });
  return signAttestation(unsigned, signer);
}

async function outcome(raw: unknown, trust: AttestationTrust, now = NOW + 60): Promise<string> {
  const res = await verifySignedAttestation(raw, trust, { now });
  return res.ok ? res.verified.verified_tier : `${res.tier} ${res.code}`;
}

async function verified(raw: unknown, trust: AttestationTrust): Promise<VerifiedSignedAttestation> {
  const res = await verifySignedAttestation(raw, trust, { now: NOW + 60 });
  if (!res.ok) throw new Error(res.detail);
  return res.verified;
}

const UNTRUSTED = "tier-d signer_untrusted";

describe("core/attestation-verify", () => {
  // admits: algorithmic: the issuer signs for many organisations, so its signature alone must not pass, and each claim is only a string to the type checker.
  test("Tier-A needs the pinned issuer, organisation and run", async () => {
    const trust = issuer.trust;
    const good = await record(issuer.signer());
    expect(await outcome(good, trust)).toBe("tier-a:hermetic-sandbox");
    const { org_id: _org, ...noOrg } = trust;
    expect(await outcome(good, noOrg)).toBe(UNTRUSTED);
    expect(await outcome(good, (await FakeIssuer.create()).trust)).toBe(UNTRUSTED);
    expect(await outcome(await record(issuer.signer({ iss: "https://other.example" })), trust)).toBe(UNTRUSTED);
    expect(await outcome(await record(issuer.signer({ org_id: "org_b" })), trust)).toBe(UNTRUSTED);
    const { org_id: _o, demeter_run_id: _r, ...bare } = issuer.signer();
    expect(await outcome(await record({ ...bare, demeter_run_id: "run_1" }), trust)).toBe(UNTRUSTED);
    expect(await outcome(await record({ ...bare, org_id: "org_a" }), trust)).toBe(UNTRUSTED);
    // The same kid with another key.
    const { privateKey } = (await FakeIssuer.create()).key;
    expect(await outcome(await record(issuer.signer({ privateKey })), trust)).toBe("tier-d signature_invalid");
  });

  // admits: algorithmic: these are the claims a person who can only push a branch controls; each one alone must refuse the record.
  test("Tier-B needs a pinned workflow on a protected ref, and never a pull request's", async () => {
    const trust = provider.trust();
    const tier = async (claims: Record<string, unknown>, pins = trust): Promise<string> => outcome(await record(await provider.signer(NOW, { sha: SHA, ...claims })), pins);
    expect(await tier({})).toBe("tier-b:oidc-runner");
    const pull = { ref: "refs/pull/13/merge", ref_protected: "false", event_name: "pull_request" };
    const pullWorkflow = "acme/repo/.github/workflows/attest.yml@refs/pull/13/merge";
    const branchWorkflow = "acme/repo/.github/workflows/attest.yml@refs/heads/topic";
    const refused: ReadonlyArray<Record<string, unknown>> = [
      { ...pull, job_workflow_ref: pullWorkflow },
      pull, // calls the pinned workflow from a pull request
      { ref: "refs/heads/topic", ref_protected: "false", job_workflow_ref: branchWorkflow },
      { ref: "refs/heads/topic" }, // another protected branch calling the pinned workflow
      { ref_protected: "false" },
      { ref_protected: true },
      { event_name: "pull_request_target" },
      { event_name: "workflow_run" },
      { repository: "mallory/repo" },
      { job_workflow_ref: "acme/repo/.github/workflows/other.yml@refs/heads/main" },
      { sha: "d".repeat(40) },
      { iss: "https://other.example" },
      { aud: "sts.example" },
    ];
    for (const claims of refused) expect([claims, await tier(claims)]).toEqual([claims, UNTRUSTED]);

    // A pin that is itself a pull request ref or a pattern pins nothing.
    const pinned = (job_workflow_ref: string) => provider.trust([{ repository: "acme/repo", job_workflow_ref }]);
    expect(await tier({ job_workflow_ref: pullWorkflow, ref: "refs/pull/13/merge" }, pinned(pullWorkflow))).toBe(UNTRUSTED);
    const pattern = "acme/repo/.github/workflows/attest.yml@refs/heads/*";
    expect(await tier({ job_workflow_ref: pattern, ref: "refs/heads/*" }, pinned(pattern))).toBe(UNTRUSTED);
    // A workflow shared from another repository, called from a protected branch.
    const shared = "acme/ci/.github/workflows/attest.yml@refs/heads/main";
    expect(await tier({ job_workflow_ref: shared, ref: "refs/heads/release" }, pinned(shared))).toBe("tier-b:oidc-runner");
  });

  // admits: algorithmic: a token outlives its five minutes only as evidence of when it was used, so it is judged at signing time and for one key.
  test("a token counts only for its own key and its own time", async () => {
    const signer = await provider.signer(NOW, { sha: SHA });
    const other = await provider.signer(NOW, { sha: SHA });
    const good = await record(signer);
    expect(await outcome(good, provider.trust(), NOW + HOUR - 1)).toBe("tier-b:oidc-runner");
    expect(await outcome(await record({ ...signer, credential: other.credential! }), provider.trust())).toBe("tier-d signature_invalid");
    expect(await outcome(await record(await provider.signer(NOW - 301, { sha: SHA })), provider.trust())).toBe("tier-d expired");
    expect(await outcome(await record(await provider.signer(NOW + 120, { sha: SHA })), provider.trust())).toBe("tier-d expired");
    expect(await outcome(good, (await FakeOidcProvider.create()).trust())).toBe("tier-d signature_invalid");
    // The record claims the pinned issuer, and the token beside it comes from another.
    const foreign = await provider.signer(NOW, { sha: SHA, iss: "https://other.example" });
    expect(await outcome(await record({ ...foreign, iss: FakeOidcProvider.ISS }), provider.trust())).toBe(UNTRUSTED);
  });

  // admits: algorithmic: a passkey proof carries its own root key and scope, so the verifier's pins must decide both.
  test("Tier-C needs an enrolled root, a scope for this repository, pack and tier, and a short life", async () => {
    const trust = passkey.trust();
    const tier = async (options: Partial<Parameters<FakePasskey["signer"]>[0]>, pins = trust, as: "tier-b" | "tier-c" = "tier-c") =>
      outcome(await record(await passkey.signer({ iat: NOW - 60, ...options }, as)), pins);
    const scope = (query: string) => ({ scope: `sr:us:mandate:ci:attest?${query}` });
    expect(await tier({})).toBe("tier-c:local-delegated");
    expect(await tier({}, (await FakePasskey.create()).trust())).toBe(UNTRUSTED);
    expect(await tier({}, passkey.trust({ enrolledRootKeys: [] }))).toBe(UNTRUSTED);
    expect(await tier({}, passkey.trust({ repository: "acme/other" }))).toBe(UNTRUSTED);
    expect(await tier(scope("repo=acme/repo&pack=other:1&tier=tier-c"))).toBe(UNTRUSTED);
    expect(await tier(scope("repo=acme/repo&pack=fixture:1"))).toBe(UNTRUSTED);
    // admits: security invariant: a scope written `name@major` is not the ratified encoding and grants nothing.
    expect(await tier(scope("repo=acme/repo&pack=fixture@1&tier=tier-c"))).toBe(UNTRUSTED);
    for (const query of ["tier=tier-c", "repo=acme&pack=fixture:1&tier=tier-c", "repo=acme/repo&tier=tier-c", "repo=acme/repo&pack=fixture:1&tier=tier-c&branch=main"]) {
      expect([query, await tier(scope(query))]).toEqual([query, UNTRUSTED]);
    }
    expect(await tier({ scope: "mandate:work:admin?work_ref=github:acme/repo" })).toBe(UNTRUSTED);
    expect(await tier({ scope: "mandate:ci:read?repo=acme/repo&pack=fixture:1&tier=tier-c" })).toBe(UNTRUSTED);
    expect(await tier({ lifetime: 8 * HOUR })).toBe("tier-c:local-delegated");
    expect(await tier({ lifetime: 8 * HOUR + 1 })).toBe(UNTRUSTED);

    // Tier-B by Mandate: only an administrator's root, and only a scope that says so.
    const tierB = scope("repo=acme/repo&pack=fixture:1&tier=tier-b");
    const admin = passkey.trust({ adminRootKeys: [passkey.key.jwk] });
    expect(await tier(tierB, admin, "tier-b")).toBe("tier-b:oidc-runner");
    expect(await tier(tierB, trust, "tier-b")).toBe(UNTRUSTED);
    expect(await tier({}, admin, "tier-b")).toBe(UNTRUSTED);
    // The Mandate had already run out when the record was signed.
    const holder = issuer.key;
    const stale = await passkey.proof(holder, { iat: NOW - 2 * HOUR });
    const live = await passkey.signer({ iat: NOW - 60 });
    expect(await outcome(await record({ ...live, privateKey: holder.privateKey, credential: { kind: "mandate-proof@1", proof: stale } }), trust)).toBe("tier-d expired");
  });

  // admits: algorithmic: a claimed tier that the credential does not earn must refuse, not downgrade.
  test("a claimed runner class grants nothing", async () => {
    const signer = await provider.signer(NOW, { sha: SHA });
    expect(await outcome(await record({ ...signer, runner_class: "tier-a:hermetic-sandbox" }), provider.trust())).toBe(UNTRUSTED);
    expect(await outcome(await record(issuer.signer({ runner_class: "tier-b:oidc-runner" })), issuer.trust)).toBe(UNTRUSTED);
    expect(await outcome(await record(signer), {})).toBe(UNTRUSTED);
  });

  // admits: algorithmic: the record's own expiry is chosen by the signer, so the tier's maximum age must hold as well.
  test("refuses records that are expired, too old or from the future", async () => {
    const long = await record(issuer.signer(), { lifetime: 3650 * DAY });
    expect(await outcome(long, issuer.trust, NOW + 7 * DAY - 1)).toBe("tier-a:hermetic-sandbox");
    expect(await outcome(long, issuer.trust, NOW + 7 * DAY)).toBe("tier-d expired");
    expect(await outcome(long, issuer.trust, NOW - 61)).toBe("tier-d expired");
    expect(await outcome(long, issuer.trust, Number.NaN)).toBe("tier-d attestation_invalid");
    expect(await outcome(await record(issuer.signer()), issuer.trust, NOW + HOUR)).toBe("tier-d expired");
    const local = await record(await passkey.signer({ iat: NOW - 60 }), { lifetime: 30 * DAY });
    expect(await outcome(local, passkey.trust(), NOW + DAY)).toBe("tier-d expired");
  });

  // admits: algorithmic: the older schema has no signature; nothing about it may be read as trust.
  test("refuses gate-attestation@2 and values that are not records", async () => {
    const v2 = await emitAttestation({ subject_sha: SHA, check_id: "unit/app", pack: "fixture@1", verdict: "pass", actor: "ci", evidence: { kind: "check-output", summary: "ok" } });
    let deep: unknown = {};
    for (let i = 0; i < 100_000; i++) deep = [deep];
    const good = await record(issuer.signer());
    for (const raw of [v2, { ...good, signature: undefined }, null, "x", [], () => 1, { ...good, evidence: { ...good.evidence, details: deep } }]) {
      expect(await outcome(raw, issuer.trust)).toBe("tier-d attestation_invalid");
    }
  });

  // admits: algorithmic: `any`, spreads and later edits all satisfy the brand's type, so only the run-time registry stops them.
  test("skips only on the verified object itself", async () => {
    const raw = structuredClone(await record(issuer.signer())) as { -readonly [K in keyof GateAttestationV3]: GateAttestationV3[K] };
    const v = await verified(raw, issuer.trust);
    raw.inputs_sha = "9".repeat(64);
    expect(v.attestation.inputs_sha).toBe(TARGET.inputs_sha);
    // An edit while the verifier waits on WebCrypto.
    raw.inputs_sha = TARGET.inputs_sha;
    const pending = verifySignedAttestation(raw, issuer.trust, { now: NOW + 60 });
    raw.inputs_sha = "9".repeat(64);
    expect(await pending).toMatchObject({ ok: true, verified: { attestation: { inputs_sha: TARGET.inputs_sha } } });
    expect(() => Object.assign(v.attestation, { verdict: "pass" })).toThrow();

    const skip = attestedSkip(v, TARGET);
    expect(skip).toMatchObject({ action: "skip", attested_from: SHA, verified_tier: "tier-a:hermetic-sandbox" });
    expect(isAttestedSkip(skip)).toBe(true);
    expect(isAttestedSkip({ ...skip })).toBe(false);
    expect(isAttestedSkip(v)).toBe(false);
    expect(attestedSkip(skip as never, TARGET)).toEqual({ action: "run", reason: "signature_invalid" });
    for (const forged of [{ ...v }, structuredClone(v), JSON.parse(JSON.stringify(v))]) {
      expect(attestedSkip(forged, TARGET)).toEqual({ action: "run", reason: "signature_invalid" });
    }
  });

  // admits: algorithmic: each comparison left out would skip a check whose inputs, environment or required tier differ.
  test("runs the check on any mismatch with the target", async () => {
    const a = await verified(await record(issuer.signer()), issuer.trust);
    const c = await verified(await record(await passkey.signer({ iat: NOW - 60 })), passkey.trust());
    const failing = await verified(await record(issuer.signer(), { verdict: "fail" }), issuer.trust);
    const reason = (v: VerifiedSignedAttestation, change: Record<string, unknown>) => {
      const decision = attestedSkip(v, { ...TARGET, ...change });
      return decision.action === "run" ? decision.reason : "skip";
    };
    expect(reason(a, { min_tier: "tier-a" })).toBe("skip");
    expect(reason(c, {})).toBe("skip");
    expect(reason(c, { min_tier: "tier-b" })).toBe("tier_too_low");
    expect(reason(a, { min_tier: "tier-z" })).toBe("tier_too_low");
    expect(reason(a, { check_id: "unit/other" })).toBe("check_mismatch");
    expect(reason(a, { pack: "fixture@2" })).toBe("check_mismatch");
    expect(reason(a, { inputs_sha: "3".repeat(64) })).toBe("inputs_sha_mismatch");
    expect(reason(a, { env_digest: "3".repeat(64) })).toBe("env_digest_mismatch");
    expect(reason(failing, {})).toBe("verdict_not_pass");
  });

  // admits: algorithmic: scope and depth in the record's own copy are not signed, so a reader must get the verified ones.
  test("replaces unsigned Mandate details with verified ones", async () => {
    const good = await record(await passkey.signer({ iat: NOW - 60 }));
    const lied = { ...good, signature: { ...good.signature, mandate_proof: { ...good.signature.mandate_proof!, scope: "mandate:org:configure" } } };
    const v = await verified(lied, passkey.trust());
    expect(v.attestation.signature.mandate_proof).toEqual(v.mandate_proof);
    expect(v.mandate_proof?.scope).toContain("ci:attest");
    // A signer that names a chain other than the one it presents.
    const signer = await passkey.signer({ iat: NOW - 60 });
    const other = { ...signer.mandate_proof!, chain_digest: "other" };
    expect(await outcome(await record({ ...signer, mandate_proof: other }), passkey.trust())).toBe("tier-d signature_invalid");
  });

  // admits: algorithmic: a claim this verifier does not know may carry a condition it would be ignoring.
  test("refuses a signed claim it does not know", async () => {
    const good = await record(issuer.signer());
    const claims = attestationClaims(good, issuer.signer());
    const sign = (payload: unknown) => es256Jws(issuer.key, { typ: ATTESTATION_JWS_TYP, kid: issuer.key.kid }, payload);
    const withJws = (jws: string) => ({ ...good, signature: { ...good.signature, jws } });
    expect(await outcome(withJws(await sign(claims)), issuer.trust)).toBe("tier-a:hermetic-sandbox");
    expect(await outcome(withJws(await sign({ ...claims, only_if: "x" })), issuer.trust)).toBe("tier-d signature_invalid");
    const crit = await es256Jws(issuer.key, { typ: ATTESTATION_JWS_TYP, kid: issuer.key.kid, crit: ["x"], x: 1 }, claims);
    expect(await outcome(withJws(crit), issuer.trust)).toBe("tier-d signature_invalid");
  });

  // admits: algorithmic: JSON escapes can grow output sixfold, so a record could be signed that every verifier then refuses.
  test("never signs a record too long to verify, and does not repeat an unknown field's name", async () => {
    const { signature: _signature, ...unsigned } = await record(issuer.signer());
    const evidence = { ...unsigned.evidence, stdout: "\u0001".repeat(200_000) };
    await expect(signAttestation({ ...unsigned, evidence }, issuer.signer())).rejects.toMatchObject({ code: "attestation_invalid" });
    const res = await verifySignedAttestation({ ...(await record(issuer.signer())), "secret-name": 1 }, issuer.trust, { now: NOW });
    expect(JSON.stringify(res)).not.toContain("secret-name");
  });

  // admits: boundary-io: a private JWK read from a file is untyped, and an error must not repeat it.
  test("imports a P-256 private key and never echoes a bad one", async () => {
    const pair = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign"])) as CryptoKeyPair;
    const jwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
    const key = await importSigningKey(jwk);
    const trust = { org_id: "org_a", issuer: { iss: FakeIssuer.ISS, jwks: { keys: [{ ...key.jwk, kid: key.kid }] } } };
    expect(await outcome(await record(issuer.signer({ privateKey: key.privateKey, kid: key.kid })), trust)).toBe("tier-a:hermetic-sandbox");
    const secret = "not-a-real-key-value";
    for (const bad of [null, {}, { ...jwk, d: secret }, { ...jwk, crv: "P-384" }]) {
      const message = await importSigningKey(bad).then(() => "imported", (error: Error) => error.message);
      expect(message).toContain("signing key");
      expect(message).not.toContain(secret);
    }
  });
});
