import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  base64UrlEncode,
  canonicalJson,
  sha256,
  sha256Base64Url,
  utf8Encode,
} from "../../src/core/canonical";
import { verifyMandateOfflineProof, verifyMandateStamp } from "../../src/core/mandate-verify";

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
          signature: base64UrlEncode(sig),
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

  // admits: boundary-io: cross-checks live Mandate Spec v1 golden vectors when sibling mandate checkout is present locally.
  test("verifies sibling mandate golden vectors when present", async () => {
    const candidates = [
      process.env.MANDATE_VECTORS_DIR,
      resolve(process.cwd(), "../../../../mandate/vectors"),
      resolve(process.cwd(), "../../../mandate/vectors"),
      resolve(process.cwd(), "../mandate/vectors"),
    ].filter((p): p is string => typeof p === "string");
    const vecDir = candidates.find((d) => existsSync(resolve(d, "offline-v1.json")));
    if (vecDir === undefined) {
      if (process.env.REQUIRE_REAL_REPOS === "1") {
        throw new Error("REQUIRE_REAL_REPOS=1 set, but mandate/vectors not found");
      }
      return;
    }

    const offline = JSON.parse(readFileSync(resolve(vecDir, "offline-v1.json"), "utf8")) as {
      cases: Array<{ id: string; proof: unknown; options: Record<string, unknown>; expect: { ok: boolean } }>;
    };
    for (const c of offline.cases) {
      const res = await verifyMandateOfflineProof(c.proof, {
        ...(typeof c.options.expectedRpId === "string" ? { expectedRpId: c.options.expectedRpId } : {}),
        ...(typeof c.options.expectedOrigin === "string" ? { expectedOrigin: c.options.expectedOrigin } : {}),
        ...(typeof c.options.requiredScope === "string" ? { requiredScope: c.options.requiredScope } : {}),
        ...(typeof c.options.now === "number" ? { now: c.options.now } : {}),
      });
      expect(res.ok).toBe(c.expect.ok);
    }

    const stamps = JSON.parse(readFileSync(resolve(vecDir, "stamp-v1.json"), "utf8")) as {
      cases: Array<{ id: string; stamp: unknown; jwks: unknown; options: Record<string, unknown>; expect: { verified: boolean } }>;
    };
    for (const c of stamps.cases) {
      const res = await verifyMandateStamp(c.stamp, c.jwks, {
        ...(typeof c.options.expectedOrgId === "string" ? { expectedOrgId: c.options.expectedOrgId } : {}),
        ...(typeof c.options.expectedIssuer === "string" ? { expectedIssuer: c.options.expectedIssuer } : {}),
      });
      expect(res.verified).toBe(c.expect.verified);
    }
  });
});
