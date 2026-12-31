import { describe, expect, test } from "bun:test";
import { computeEnvDigest, computeInputsSha } from "../../src/core/attestation-inputs";
import { attestationClaims, claimsMatchAttestation, emitAttestationV3, type GateAttestationV3, parseAttestationV3 } from "../../src/core/attestation-v3";

const BLOB_A = "a".repeat(40);
const BLOB_B = "b".repeat(40);
const CHECK = { id: "unit/app", command: ["true"] };
const SIGNER = { iss: "https://ci.example", runner_class: "tier-b:oidc-runner" as const };

const base = {
  subject_sha: "c".repeat(40),
  inputs_sha: "1".repeat(64),
  env_digest: "2".repeat(64),
  check_id: "unit/app",
  pack: "fixture@1",
  verdict: "pass" as const,
  actor: "ci",
  evidence: { kind: "check-output" as const, summary: "ok" },
  signed_at: "2026-12-31T16:30:00Z",
  expires_at: "2027-01-01T16:30:00Z",
};

const signedRecord = async (overrides: Partial<typeof base> = {}): Promise<GateAttestationV3> => ({
  ...(await emitAttestationV3({ ...base, ...overrides })),
  signature: { alg: "ES256", jws: "e30.e30.AA" },
});

describe("core/attestation-inputs", () => {
  // admits: algorithmic: a digest that drops a hashed field, or depends on listing order, gives a false skip or a needless run; types cannot see either.
  test("digests ignore listing order and change with every hashed field", async () => {
    const files = [{ path: "a-b", mode: "100644", blob_sha: BLOB_A }, { path: "B/x", mode: "100755", blob_sha: BLOB_B }];
    const sha = await computeInputsSha({ check: CHECK, files });
    expect(await computeInputsSha({ check: CHECK, files: [...files].reverse() })).toBe(sha);
    // A fixed value: another implementation of this format must produce the same digest.
    expect(sha).toBe("ca3101a0b3a6506e325d5a6e43ffac205c01700a967810244a88e0ccb2d9aa42");
    const env = { os_arch: "linux-x64", runtimes: { bun: "1.4.4" }, env: { TZ: null } };
    const digest = await computeEnvDigest(env);
    expect(digest).toBe("47449d8b62ed2cf743637d1673ad3c706400e42def5f0971e47569cd62b0225c");

    const changed = await Promise.all([
      computeInputsSha({ check: { ...CHECK, command: ["false"] }, files }),
      computeInputsSha({ check: CHECK, files: [files[0]!] }),
      computeInputsSha({ check: CHECK, files: [files[0]!, { path: "B/x", mode: "100755", blob_sha: BLOB_A }] }),
      computeInputsSha({ check: CHECK, files: [files[0]!, { path: "B/y", mode: "100755", blob_sha: BLOB_B }] }),
      computeInputsSha({ check: CHECK, files: [files[0]!, { path: "B/x", mode: "100644", blob_sha: BLOB_B }] }),
      computeEnvDigest({ ...env, os_arch: "linux-arm64" }),
      computeEnvDigest({ ...env, runtimes: { bun: "1.4.5" } }),
      computeEnvDigest({ ...env, env: { TZ: "" } }),
    ]);
    expect(new Set([sha, digest, ...changed]).size).toBe(10);
  });

  // admits: algorithmic: an empty list hashes to one constant that would match every commit, and a duplicate or escaping path makes the digest ambiguous.
  test("refuses empty, duplicate and escaping inputs, and inexact runtimes", async () => {
    const one = { path: "a", mode: "100644", blob_sha: BLOB_A };
    for (const files of [[], [one, one], [{ ...one, path: "../a" }], [{ ...one, path: "/a" }], [{ ...one, path: "a//b" }], [{ ...one, blob_sha: "abc" }], [{ ...one, mode: "160000" }]]) {
      expect(computeInputsSha({ check: CHECK, files })).rejects.toThrow();
    }
    expect(computeEnvDigest({ os_arch: "linux-x64", runtimes: { bun: "latest" }, env: {} })).rejects.toThrow();
    expect(computeEnvDigest({ os_arch: "Linux 6.18", runtimes: {}, env: {} })).rejects.toThrow();
  });
});

describe("core/attestation-v3", () => {
  // admits: algorithmic: times must stay out of attestation_sha but inside the signed claims, or a record's expiry could be extended without breaking its signature.
  test("keeps times out of the digest and binds them in the claims", async () => {
    const record = await signedRecord();
    const later = await signedRecord({ expires_at: "2027-01-02T16:30:00Z" });
    expect(later.attestation_sha).toBe(record.attestation_sha);
    const claims = { ...attestationClaims(record, SIGNER) };
    expect(claimsMatchAttestation(claims, record)).toBe(true);
    expect(claimsMatchAttestation(claims, later)).toBe(false);
    for (const key of ["attestation_sha", "inputs_sha", "env_digest", "check_id", "verdict", "iat"]) {
      expect(claimsMatchAttestation({ ...claims, [key]: "other" }, record)).toBe(false);
    }
  });

  // admits: algorithmic: both digests are recomputed on parse, so an edit to any hashed field is caught before a signature is looked at.
  test("parses an exact record and refuses altered or extended ones", async () => {
    const record = await signedRecord();
    expect(await parseAttestationV3(JSON.parse(JSON.stringify(record)))).toEqual({ ok: true, attestation: record });
    const code = async (raw: unknown) => {
      const res = await parseAttestationV3(raw);
      return res.ok ? "ok" : res.code;
    };
    expect(await code({ ...record, runner_class: "tier-a:hermetic-sandbox" })).toBe("attestation_invalid");
    expect(await code({ ...record, expires_at: "2027-02-30T00:00:00Z" })).toBe("attestation_invalid");
    expect(await code({ ...record, inputs_sha: "3".repeat(64) })).toBe("attestation_tampered");
    expect(await code({ ...record, verdict: "waived" })).toBe("attestation_tampered");
    expect(await code({ ...record, evidence: { ...record.evidence, summary: "edited" } })).toBe("attestation_tampered");
  });

  // admits: algorithmic: a secret must be gone before hashing, or the published digest would commit to it.
  test("redacts secrets before hashing", async () => {
    const secret = ["ghp", "_", "9".repeat(40)].join("");
    const record = await signedRecord({ actor: `bot ${secret}`, evidence: { kind: "check-output", summary: secret } });
    expect(JSON.stringify(record)).not.toContain(secret);
    expect((await parseAttestationV3(record)).ok).toBe(true);
  });
});
