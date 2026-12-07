import { describe, expect, test } from "bun:test";
import {
  buildAttestationBundle,
  emitAttestation,
  fromGateReceiptV3,
  toLegacyVerdict,
  verifyAttestationIntegrity,
} from "../../src/core/attestation";
import { canonicalJson } from "../../src/core/canonical";

describe("core/attestation", () => {
  // admits: algorithmic: verifies byte-for-byte determinism, canonical key ordering, and SHA-256 content addressing across repeated emissions.
  test("emits byte-identical canonical JSON and self-verifying digests across runs", async () => {
    const input = {
      subject_sha: "69af4dddb953a4e8bebcbaead6fa68ef1a8d2363",
      check_id: "launch-readiness/public-cli-parity",
      pack: "launch-readiness@1",
      verdict: "pass" as const,
      actor: "ci-runner",
      rule_ids: ["release-b", "release-a", "release-b"],
      evidence: {
        kind: "check-output" as const,
        summary: "All 4 CLI invocations match --help tree",
        details: { z: 2, a: 1 },
      },
    };
    const a1 = await emitAttestation(input);
    const a2 = await emitAttestation(input);
    expect(canonicalJson(a1)).toBe(canonicalJson(a2));
    expect(a1.evidence_sha).toMatch(/^[0-9a-f]{64}$/);
    expect(a1.attestation_sha).toMatch(/^[0-9a-f]{64}$/);
    expect(a1.rule_ids).toEqual(["release-a", "release-b"]);

    const verified = await verifyAttestationIntegrity(a1);
    expect(verified).toEqual({
      ok: true,
      attestation_sha: a1.attestation_sha,
      evidence_sha: a1.evidence_sha,
    });
  });

  // admits: algorithmic: verifies secrets nested in evidence are redacted BEFORE hashing and tamper mutations fail verification.
  test("redacts nested secrets before hashing and rejects tampered attestations", async () => {
    const rawSecret = ["ghp", "_", "9".repeat(40)].join("");
    const att = await emitAttestation({
      subject_sha: "69af4dddb953a4e8bebcbaead6fa68ef1a8d2363",
      check_id: "custom/smoke",
      pack: "custom@1",
      verdict: "fail",
      actor: `bot:${rawSecret}`,
      evidence: {
        kind: "check-output",
        summary: `Failed with token ${rawSecret}`,
        stdout: `GITHUB_TOKEN=${rawSecret}`,
      },
    });
    const serialized = JSON.stringify(att);
    expect(serialized).not.toContain(rawSecret);
    expect((await verifyAttestationIntegrity(att)).ok).toBe(true);

    const tamperedEvidence = {
      ...att,
      evidence: { ...att.evidence, summary: "tampered" },
    };
    const r1 = await verifyAttestationIntegrity(tamperedEvidence);
    expect(r1.ok).toBe(false);
    if (!r1.ok) expect(r1.code).toBe("attestation_tampered");

    const tamperedVerdict = { ...att, verdict: "pass" };
    const r2 = await verifyAttestationIntegrity(tamperedVerdict);
    expect(r2.ok).toBe(false);
    if (!r2.ok) expect(r2.code).toBe("attestation_tampered");

    const bundle = await buildAttestationBundle({
      subject_sha: att.subject_sha,
      attestations: [att],
    });
    expect(bundle.verdict).toBe("fail");
    expect(bundle.bundle_sha).toMatch(/^[0-9a-f]{64}$/);
  });

  // admits: algorithmic: verifies lossless verdict and mandate mapping from legacy gate-receipt@v3 to gate-attestation@2.
  test("bridges legacy gate-receipt@v3 records losslessly", async () => {
    const converted = await fromGateReceiptV3({
      schema: "gate-receipt@v3",
      gate: "plan-review",
      issue: "ABC-42",
      verdict: "PASS",
      user_impact: "U1",
      rubrics: ["plan-shape@1"],
      actor: "reviewer@example.com",
      artifact: {
        _tag: "git",
        repo: "acme/repo",
        ref: "main",
        commit: "69af4dddb953a4e8bebcbaead6fa68ef1a8d2363",
        path: "docs/plan.md",
        sha256: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      },
      mandate: {
        chain_digest: "Pb7wl5YDI55jo3Q2bbZ8HpcXKzsrvlYj3LShFuroosY",
        scope: "mandate:work:admin?work_ref=github:acme/repo",
      },
      evidence: [],
      recorded_at: "2026-12-07T00:00:00Z",
    });

    expect(converted.verdict).toBe("pass");
    expect(toLegacyVerdict(converted.verdict)).toBe("PASS");
    expect(converted.mandate_proof?.chain_digest).toBe("Pb7wl5YDI55jo3Q2bbZ8HpcXKzsrvlYj3LShFuroosY");
    expect(converted.legacy_receipt?.user_impact).toBe("U1");
    expect((await verifyAttestationIntegrity(converted)).ok).toBe(true);
  });
});
