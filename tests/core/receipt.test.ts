import { describe, expect, test } from "bun:test";
import { emitAttestation } from "../../src/core/attestation";
import { sha256Hex } from "../../src/core/canonical";
import {
  GATES_CONTRACT_V1,
  evaluateStoredReceipt,
  extractIssueKeyFromText,
  parseGateReceipt,
  parseReceiptCollection,
} from "../../src/core/receipt";

const ARTIFACT_SHA = "a".repeat(64);

async function makeV2Receipt(overrides: Record<string, unknown> = {}) {
  const content = "verified scope note";
  const contentSha = await sha256Hex(content);
  return {
    schema: "gate-receipt@v2",
    gate: "understand-scope",
    issue: "ABC-42",
    verdict: "PASS",
    actor: "ci-bot",
    recorded_at: "2026-12-10T01:00:00.000Z",
    artifact: { _tag: "file", path: "scope.md", sha256: ARTIFACT_SHA },
    evidence: [{ kind: "text", content, sha256: contentSha }],
    user_impact: "U1",
    rubrics: ["user-impact@1"],
    ...overrides,
  };
}

describe("core/receipt", () => {
  // admits: algorithmic: verifies v1/v2/v3 receipt decoding, forged-mandate & gate-attestation@2 refusal, latest-wins ordering, inline SHA-256 verification, and PASS/AMENDED/SKIPPED/BLOCKING/human-grant branches.
  test("parses v1/v2/v3 receipts, rejects attestations and forged mandates, enforces latest-wins and digest/grant rules", async () => {
    const passV2 = await makeV2Receipt();
    const olderPass = await makeV2Receipt({
      gate: "plan-review",
      recorded_at: "2026-12-10T01:00:00.000Z",
      verdict: "PASS",
    });
    const newerBlocking = await makeV2Receipt({
      gate: "plan-review",
      recorded_at: "2026-12-10T02:00:00.000Z",
      verdict: "BLOCKING",
    });
    const skippedDoctrine = await makeV2Receipt({
      gate: "sdk-check",
      verdict: "SKIPPED",
      authorized: "doctrine:rapid-prototype",
    });
    const skippedNoGrant = await makeV2Receipt({
      gate: "premise-gate",
      verdict: "SKIPPED",
    });
    const skippedStampedV3 = await makeV2Receipt({
      schema: "gate-receipt@v3",
      gate: "door-signoff",
      verdict: "SKIPPED",
      mandate: {
        id: "mnd_1",
        use_id: "use_1",
        root_id: "root_1",
        scope: "mandate:gate:skip?gate=door-signoff",
        chain_digest: "digest_1",
        attestation: "header.payload.sig",
      },
    });
    const forgedV2 = await makeV2Receipt({
      gate: "forged-v2",
      mandate: { chain_digest: "x", scope: "mandate:gate:skip" },
    });
    const v1DoctrineSkip = {
      schema: "gate-receipt@v1",
      gate: "legacy-gate",
      issue: "ABC-42",
      verdict: "SKIPPED",
      artifact: { path: "note.md", sha256: ARTIFACT_SHA },
      doctrine: { path: "doctrine.md", sha256: ARTIFACT_SHA },
      actor: "legacy-bot",
      evidence: ["v1 text evidence"],
      recorded_at: "2026-12-01T00:00:00.000Z",
    };

    // gate-attestation@2 must never parse as a gate receipt
    const att = await emitAttestation({
      subject_sha: "abcdef1234567890",
      check_id: "launch-readiness/zero-internal-leak",
      pack: "launch-readiness@1",
      verdict: "pass",
      actor: "bot",
      evidence: { kind: "inline", summary: "ok" },
    });
    expect("error" in parseGateReceipt(att)).toBe(true);

    // Forged mandate on v2 or on a marker v3 is rejected
    const forgedRes = parseGateReceipt(forgedV2, { source: "store" });
    expect("error" in forgedRes && forgedRes.forgedMandate).toBe(true);
    const markerV3 = parseGateReceipt(skippedStampedV3, { source: "marker" });
    expect("error" in markerV3 && markerV3.forgedMandate).toBe(true);

    const listing = parseReceiptCollection(
      {
        contract_version: GATES_CONTRACT_V1,
        issue: "ABC-42",
        invalid: 0,
        receipts: [
          { comment_id: "c1", created_at: "2026-12-10T01:00:00.000Z", source: "store", payload: passV2 },
          { comment_id: "c2", created_at: "2026-12-10T01:00:00.000Z", source: "store", payload: olderPass },
          { comment_id: "c3", created_at: "2026-12-10T02:00:00.000Z", source: "store", payload: newerBlocking },
          { comment_id: "c4", created_at: "2026-12-10T01:00:00.000Z", source: "store", payload: skippedDoctrine },
          { comment_id: "c5", created_at: "2026-12-10T01:00:00.000Z", source: "store", payload: skippedNoGrant },
          { comment_id: "c6", created_at: "2026-12-10T01:00:00.000Z", source: "store", payload: skippedStampedV3 },
          { comment_id: "c7", created_at: "2026-12-10T01:00:00.000Z", source: "store", payload: forgedV2 },
          { comment_id: "c8", created_at: "2026-12-01T00:00:00.000Z", source: "marker", payload: v1DoctrineSkip },
        ],
      },
      { expectedIssue: "ABC-42", requireContractEnvelope: true },
    );
    expect("error" in listing).toBe(false);
    if ("error" in listing) return;
    expect(listing.invalidCount).toBe(1);

    // PASS receipt succeeds
    const rPass = await evaluateStoredReceipt(listing, { issue: "ABC-42", gate: "understand-scope" });
    expect(rPass.ok && rPass.verdict).toBe("pass");
    // require_human_grant rejects PASS without human authorized grant
    const rNeedHuman = await evaluateStoredReceipt(listing, { issue: "ABC-42", gate: "understand-scope", requireHumanGrant: true });
    expect(!rNeedHuman.ok && rNeedHuman.code).toBe("receipt_verdict_failed");
    // Newer BLOCKING overrides older PASS
    const rBlock = await evaluateStoredReceipt(listing, { issue: "ABC-42", gate: "plan-review" });
    expect(!rBlock.ok && rBlock.code).toBe("receipt_verdict_failed");
    // Doctrine SKIPPED waives by default, fails under allowSkipped:false and requireHumanGrant:true
    const rSkip = await evaluateStoredReceipt(listing, { issue: "ABC-42", gate: "sdk-check" });
    expect(rSkip.ok && rSkip.verdict).toBe("waived");
    const rNoSkip = await evaluateStoredReceipt(listing, { issue: "ABC-42", gate: "sdk-check", allowSkipped: false });
    expect(!rNoSkip.ok && rNoSkip.code).toBe("receipt_verdict_failed");
    const rDocNotHuman = await evaluateStoredReceipt(listing, { issue: "ABC-42", gate: "sdk-check", requireHumanGrant: true });
    expect(!rDocNotHuman.ok && rDocNotHuman.code).toBe("receipt_verdict_failed");
    // Unauthorized SKIPPED fails closed
    const rUnauth = await evaluateStoredReceipt(listing, { issue: "ABC-42", gate: "premise-gate" });
    expect(!rUnauth.ok && rUnauth.code).toBe("receipt_verdict_failed");
    // Server-stamped v3 mandate SKIPPED waives even under requireHumanGrant:true
    const rStamped = await evaluateStoredReceipt(listing, { issue: "ABC-42", gate: "door-signoff", requireHumanGrant: true });
    expect(rStamped.ok && rStamped.verdict).toBe("waived");
    if (rStamped.ok) expect(rStamped.mandateProof?.kind).toBe("mandate-stamp@1");
    // Forged v2 was filtered out -> missing
    const rForged = await evaluateStoredReceipt(listing, { issue: "ABC-42", gate: "forged-v2" });
    expect(!rForged.ok && rForged.code).toBe("receipt_missing");
    // v1 doctrine skip waives
    const rV1 = await evaluateStoredReceipt(listing, { issue: "ABC-42", gate: "legacy-gate" });
    expect(rV1.ok && rV1.verdict).toBe("waived");

    // Tampered inline evidence digest fails closed
    const tampered = await makeV2Receipt({
      evidence: [{ kind: "text", content: "mutated text", sha256: await sha256Hex("original text") }],
    });
    const tamperedCol = parseReceiptCollection([tampered]);
    expect("error" in tamperedCol).toBe(false);
    if ("error" in tamperedCol) return;
    const rTampered = await evaluateStoredReceipt(tamperedCol, { issue: "ABC-42", gate: "understand-scope" });
    expect(!rTampered.ok && rTampered.code).toBe("receipt_tampered");
  });

  // admits: algorithmic: validates branch-ref-first issue key extraction, title fallback, and case normalization.
  test("extracts issue keys from branch refs and PR titles with ref-first precedence", () => {
    expect(extractIssueKeyFromText("dev/abc-123-add-receipts", "feat: something (ABC-999)")).toEqual({
      key: "ABC-123",
      from: "ref",
    });
    expect(extractIssueKeyFromText("feat/add-receipts", "feat: add receipt support (ABC-999)")).toEqual({
      key: "ABC-999",
      from: "title",
    });
    expect(extractIssueKeyFromText("feat/no-key", "chore: clean docs")).toEqual({
      key: null,
      from: "none",
    });
  });
});
