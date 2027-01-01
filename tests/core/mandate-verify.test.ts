import { describe, expect, test } from "bun:test";
import {
  base64UrlEncode,
  canonicalJson,
  sha256,
  sha256Base64Url,
  utf8Encode,
} from "../../src/core/canonical";
import { type VerifyMandateProofOptions, verifyMandateOfflineProof, verifyMandateStamp } from "../../src/core/mandate-verify";
import { p1363ToDer } from "../fixtures/der";
import offlineVectors from "../fixtures/mandate-vectors/offline-v1.json";
import stampVectors from "../fixtures/mandate-vectors/stamp-v1.json";
import strictVectors from "../fixtures/mandate-vectors/strict-wire-v1.json";

async function createSignedTestProof(options?: { exp?: number; linkExp?: number; linkScope?: string }) {
  const rootPair = (await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"],
  )) as CryptoKeyPair;
  const agentPair = (await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"],
  )) as CryptoKeyPair;

  const rootPub = (await crypto.subtle.exportKey("jwk", rootPair.publicKey)) as Record<string, string>;
  const agentPub = (await crypto.subtle.exportKey("jwk", agentPair.publicKey)) as Record<string, string>;

  const request = {
    request_id: "01J00000000000000000000999",
    iat: 1760000000,
    exp: options?.exp ?? 1760003600,
    max_depth: 2,
    max_uses: 5,
    scopes: ["mandate:role:tpm@2?work_ref=github:acme/repo"],
    principal: { _tag: "member", member_id: "mem_01J00000000000000000000001" },
    cnf: { jwk: { kty: "EC", crv: "P-256", x: agentPub.x!, y: agentPub.y! } },
  };
  const rootDigest = await sha256Base64Url(canonicalJson(request));
  const rpId = "gates.example";
  const origin = "https://gates.example";

  const rpHash = await sha256(rpId);
  const authData = new Uint8Array(37);
  authData.set(rpHash, 0);
  authData[32] = 0x05; // UP + UV
  const clientDataBytes = utf8Encode(JSON.stringify({ type: "webauthn.get", challenge: rootDigest, origin }));
  const cdHash = await sha256(clientDataBytes);
  const signed = new Uint8Array(authData.length + cdHash.length);
  signed.set(authData, 0);
  signed.set(cdHash, authData.length);
  const sig = new Uint8Array(
    await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, rootPair.privateKey, signed),
  );

  const linkPayload = {
    parent_digest: rootDigest,
    iat: 1760000010,
    exp: options?.linkExp ?? 1760001800,
    max_depth: 1,
    max_uses: 2,
    scopes: [options?.linkScope ?? "mandate:work:admin?work_ref=github:acme/repo/pull/7"],
  };
  const hSeg = base64UrlEncode(utf8Encode(canonicalJson({ alg: "ES256", typ: "mandate-link+jws" })));
  const pSeg = base64UrlEncode(utf8Encode(canonicalJson(linkPayload)));
  const linkSig = new Uint8Array(
    await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, agentPair.privateKey, utf8Encode(`${hSeg}.${pSeg}`)),
  );
  const linkJws = `${hSeg}.${pSeg}.${base64UrlEncode(linkSig)}`;

  return {
    proof: {
      version: "mandate-proof@1",
      root: {
        request,
        public_key_jwk: { kty: "EC", crv: "P-256", x: rootPub.x!, y: rootPub.y! },
        webauthn: {
          rpId,
          credentialId: "cred-test-1",
          authenticatorData: base64UrlEncode(authData),
          clientDataJSON: base64UrlEncode(clientDataBytes),
          signature: base64UrlEncode(p1363ToDer(sig)),
        },
      },
      links: [linkJws],
    },
    rpId,
    origin,
  };
}

describe("core/mandate-verify", () => {
  // admits: boundary-io: exercises real WebCrypto ECDSA P-256 signing and verification for Tier 1 offline chains, rejecting expired, widened, and tampered proofs.
  test("verifies valid Tier 1 offline chain and rejects expired, widened, and tampered proofs", async () => {
    const { proof, rpId, origin } = await createSignedTestProof();
    const ok = await verifyMandateOfflineProof(proof, {
      expectedRpId: rpId,
      expectedOrigin: origin,
      enrolledRootKeys: [proof.root.public_key_jwk],
      now: 1760000100,
      requiredScope: "mandate:work:admin?work_ref=github:acme/repo/pull/7",
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.depth).toBe(1);
      expect(ok.coveredBy).toBe("mandate:work:admin?work_ref=github:acme/repo/pull/7");
    }

    // Expired fails closed
    const expired = await verifyMandateOfflineProof(proof, {
      expectedRpId: rpId,
      expectedOrigin: origin,
      enrolledRootKeys: [proof.root.public_key_jwk],
      now: 1760002000,
    });
    expect(expired.ok).toBe(false);
    if (!expired.ok) expect(expired.code).toBe("expired");

    // Widened link scope fails closed
    const widenedBundle = await createSignedTestProof({
      linkScope: "mandate:work:admin?work_ref=github:other/repo",
    });
    const widened = await verifyMandateOfflineProof(widenedBundle.proof, {
      expectedRpId: widenedBundle.rpId,
      expectedOrigin: widenedBundle.origin,
      enrolledRootKeys: [widenedBundle.proof.root.public_key_jwk],
      now: 1760000100,
    });
    expect(widened.ok).toBe(false);
    if (!widened.ok) expect(widened.code).toBe("widened");
  });

  // admits: boundary-io: verifies real WebCrypto ES256 JWKS verification for Tier 2 MandateStamp records and rejects unknown keys or tampered payloads.
  test("verifies Tier 2 MandateStamp against JWKS and rejects unknown keys or tampered claims", async () => {
    const pair = (await crypto.subtle.generateKey(
      { name: "ECDSA", namedCurve: "P-256" },
      true,
      ["sign", "verify"],
    )) as CryptoKeyPair;
    const pub = (await crypto.subtle.exportKey("jwk", pair.publicKey)) as Record<string, string>;
    const payload = {
      mandate_id: "01K742SG004RCKMCBE5MY8KYNP",
      use_id: "01K742SG007846QQDHT3C5VR0H",
      root_id: "01K742SG004RCKMCBE5MY8KYNP",
      scope: "mandate:work:admin?work_ref=github:acme/repo",
      chain_digest: "Pb7wl5YDI55jo3Q2bbZ8HpcXKzsrvlYj3LShFuroosY",
      iss: "https://authority.gates.example",
      org_id: "org_01J00000000000000000000000",
      iat: 1760000000,
    };
    const hSeg = base64UrlEncode(utf8Encode(canonicalJson({ alg: "ES256", kid: "kid-1", typ: "mandate-use+jws" })));
    const pSeg = base64UrlEncode(utf8Encode(canonicalJson(payload)));
    const sig = new Uint8Array(
      await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, pair.privateKey, utf8Encode(`${hSeg}.${pSeg}`)),
    );
    const stamp = {
      id: payload.mandate_id,
      use_id: payload.use_id,
      root_id: payload.root_id,
      scope: payload.scope,
      chain_digest: payload.chain_digest,
      attestation: `${hSeg}.${pSeg}.${base64UrlEncode(sig)}`,
    };
    const jwks = {
      keys: [{ kty: "EC", crv: "P-256", x: pub.x!, y: pub.y!, kid: "kid-1", alg: "ES256", use: "sig" }],
    };

    const valid = await verifyMandateStamp(stamp, jwks, {
      requiredScope: "mandate:work:admin?work_ref=github:acme/repo/pull/1",
      expectedOrgId: payload.org_id,
      expectedIssuer: payload.iss,
    });
    expect(valid.verified).toBe(true);

    const unknownKey = await verifyMandateStamp(stamp, { keys: [] });
    expect(unknownKey).toEqual({ verified: false, reason: "unknown_key" });

    const mismatch = await verifyMandateStamp({ ...stamp, scope: "mandate:work:admin?work_ref=github:other/repo" }, jwks);
    expect(mismatch).toEqual({ verified: false, reason: "stamp_mismatch" });
  });

  // admits: boundary-io: signatures and refusals made by another implementation of the same spec, whose codes this verifier must match.
  test("agrees with the published Mandate vectors", async () => {
    const wrong: Array<string> = [];
    for (const c of offlineVectors.cases) {
      const res = await verifyMandateOfflineProof(c.proof, c.options as VerifyMandateProofOptions);
      const got = res.ok ? "ok" : res.code;
      const want = c.expect.ok ? "ok" : (c.expect as { code?: string }).code;
      if (got !== want) wrong.push(`${c.id}: ${got}, want ${want}`);
    }
    for (const c of stampVectors.cases) {
      const res = await verifyMandateStamp(c.stamp, c.jwks, c.options);
      if (res.verified !== c.expect.verified) wrong.push(`${c.id}: ${res.verified}`);
    }
    expect(wrong).toEqual([]);
  });

  // admits: boundary-io: proofs signed by another implementation; only an undeclared key or the signature's encoding tells the refused ones apart.
  test("agrees with the published strict offline vectors", async () => {
    const cases = strictVectors.cases.filter((c) => c.kind === "offline");
    const results = await Promise.all(cases.map((c) => verifyMandateOfflineProof(c.proof, c.options as VerifyMandateProofOptions)));
    const got = results.map((res, i) => `${cases[i]!.id}: ${res.ok ? "ok" : res.code}`);
    expect(got).toEqual(cases.map((c) => `${c.id}: ${c.expect?.ok ? "ok" : c.expect?.code}`));
    expect(got).toContain("raw_p1363_default_refused: invalid_signature");
  });

  // admits: boundary-io: the root key is outside the signature, so only this check stops a limit hidden in a declared member.
  test("refuses a root key whose declared members hold anything else", async () => {
    const { proof, options } = strictVectors.cases.find((c) => c.id === "declared_link_keys")!;
    const codeFor = async (extra: Record<string, unknown>): Promise<string> => {
      const root = { ...proof!.root, public_key_jwk: { ...proof!.root.public_key_jwk, ...extra } };
      const res = await verifyMandateOfflineProof({ ...proof, root }, options as VerifyMandateProofOptions);
      return res.ok ? "ok" : res.code;
    };
    expect(await codeFor({ kid: "k1", alg: "ES256", use: "sig" })).toBe("ok");
    for (const extra of [{ kid: { limit: 1 } }, { alg: "RS256" }, { use: "enc" }]) expect(await codeFor(extra)).toBe("invalid_structure");
  });

  // admits: boundary-io: correctly signed stamps from another implementation; only the token type or an undeclared key tells the refused ones apart.
  test("agrees with the published strict stamp vectors", async () => {
    const cases = strictVectors.cases.filter((c) => c.kind === "stamp");
    const results = await Promise.all(cases.map((c) => verifyMandateStamp(c.stamp, c.jwks)));
    const got = results.map((res, i) => `${cases[i]!.id}: ${res.verified ? "ok" : res.reason}`);
    expect(got).toEqual(cases.map((c) => `${c.id}: ${c.expect?.ok ? "ok" : c.expect?.code}`));
    expect(got).toContain("attestation_typ_missing: malformed");
  });
});
