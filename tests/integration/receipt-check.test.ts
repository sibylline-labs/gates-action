import { describe, expect, test } from "bun:test";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { emitAttestation, verifyAttestationIntegrity } from "../../src/core/attestation";
import { base64UrlEncode, sha256Hex, utf8Encode } from "../../src/core/canonical";
import { GATES_CONTRACT_V1 } from "../../src/core/receipt";
import { evaluateGates } from "../../src/runner/evaluate";

async function buildReceipt(gate: string, issue: string, artifactText: string, extra: Record<string, unknown> = {}) {
  const artifactBytes = utf8Encode(artifactText);
  const artifactSha = await sha256Hex(artifactBytes);
  const compressed = gzipSync(Buffer.from(artifactBytes));
  const evText = `evidence for ${gate}`;
  const evSha = await sha256Hex(evText);
  return {
    schema: "gate-receipt@v2",
    gate,
    issue,
    verdict: "PASS",
    actor: "workflow-runner",
    recorded_at: "2026-12-10T01:00:00.000Z",
    artifact: {
      _tag: "file",
      path: `${gate}.md`,
      sha256: artifactSha,
      copy: { encoding: "gzip+base64", content: compressed.toString("base64"), bytes: artifactBytes.byteLength },
    },
    evidence: [{ kind: "text", content: evText, sha256: evSha }],
    user_impact: "U1",
    rubrics: ["user-impact@1"],
    ...extra,
  };
}

async function signMandateStamp(scope: string): Promise<{ stamp: Record<string, unknown>; jwks: Record<string, unknown> }> {
  const pair = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"])) as CryptoKeyPair;
  const pub = (await crypto.subtle.exportKey("jwk", pair.publicKey)) as Record<string, string>;
  const kid = "stamp-key-1";
  const header = base64UrlEncode(utf8Encode(JSON.stringify({ alg: "ES256", typ: "mandate-use+jws", kid })));
  const payloadObj = {
    iss: "https://mandate.example",
    org_id: "org_01J00000000000000000000001",
    mandate_id: "mnd_01",
    use_id: "use_01",
    root_id: "root_01",
    scope,
    chain_digest: "chain_digest_01",
  };
  const payload = base64UrlEncode(utf8Encode(JSON.stringify(payloadObj)));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, pair.privateKey, utf8Encode(`${header}.${payload}`)));
  return {
    stamp: {
      id: payloadObj.mandate_id,
      use_id: payloadObj.use_id,
      root_id: payloadObj.root_id,
      scope: payloadObj.scope,
      chain_digest: payloadObj.chain_digest,
      attestation: `${header}.${payload}.${base64UrlEncode(sig)}`,
    },
    jwks: { keys: [{ kty: "EC", crv: "P-256", kid, x: pub.x!, y: pub.y! }] },
  };
}

describe("integration/receipt-check", () => {
  // admits: integration: exercises a 4-gate factory-shaped gates-policy@2 end-to-end against a real HTTP gates-contract/v1 receipt store, verifying single-request caching, PR event issue extraction, redirect refusal, wrong-issue refusal, bearer-without-URL refusal, and tampered artifact.copy refusal.
  test("evaluates 4-gate receipt policy against HTTP gates-contract/v1 store with single-request caching and fail-closed guards", async () => {
    const base = join(process.cwd(), ".scratch");
    mkdirSync(base, { recursive: true });
    const dir = mkdtempSync(join(base, "receipt-http-"));

    const r1 = await buildReceipt("understand-scope", "ABC-42", "# Scope");
    const r2 = await buildReceipt("premise-gate", "ABC-42", "# Premise");
    const r3 = await buildReceipt("plan-review", "ABC-42", "# Plan");
    const r4 = await buildReceipt("final-gates", "ABC-42", "diff --git a/x b/x");

    let requestCount = 0;
    let mode: "ok" | "redirect" | "wrong-issue" | "bad-copy" = "ok";
    const server = createServer((req, res) => {
      requestCount += 1;
      if (req.method !== "GET" || req.headers.authorization !== "Bearer test-read-bearer") {
        res.writeHead(401, { "content-type": "application/problem+json" });
        res.end(JSON.stringify({ code: "unauthorized" }));
        return;
      }
      if (mode === "redirect") {
        res.writeHead(302, { location: "https://other.example/steal" });
        res.end();
        return;
      }
      const list = mode === "bad-copy"
        ? [{ ...r1, artifact: { ...r1.artifact, copy: { ...r1.artifact.copy, bytes: 999 } } }, r2, r3, r4]
        : [r1, r2, r3, r4];
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({
        contract_version: GATES_CONTRACT_V1,
        issue: mode === "wrong-issue" ? "ABC-999" : "ABC-42",
        invalid: 0,
        mandate_active: false,
        prose_cutover_at: null,
        receipts: list.map((payload, idx) => ({
          comment_id: `comment-${idx + 1}`,
          created_at: payload.recorded_at,
          marker_version: "v2",
          author: { kind: "app", name: "gates" },
          source: "store",
          record_sha256: "b".repeat(64),
          payload,
        })),
      }));
    });
    const port = await new Promise<number>((r) => server.listen(0, "127.0.0.1", () => r((server.address() as AddressInfo).port)));

    try {
      const eventFile = join(dir, "event.json");
      writeFileSync(eventFile, JSON.stringify({
        pull_request: {
          title: "feat: workflow check",
          head: { ref: "dev/abc-42-receipts" },
        },
      }));
      writeFileSync(
        join(dir, "gates.yaml"),
        `schema: gates-policy@2
rules:
  - id: workflow-gates
    when: { always: true }
    require:
      - receipt:understand-scope
      - receipt:premise-gate
      - receipt:plan-review
      - receipt:final-gates
`,
      );

      // 1. Happy path: 4 gates verified in ONE HTTP GET via PR event issue extraction
      const bundle = await evaluateGates({
        cwd: dir,
        policyPath: "gates.yaml",
        receiptStoreUrl: `http://127.0.0.1:${port}`,
        actor: "ci-runner",
        env: { GITHUB_EVENT_PATH: eventFile, GATES_RECEIPT_TOKEN: "test-read-bearer" },
      });
      expect(bundle.verdict).toBe("pass");
      expect(requestCount).toBe(1);
      expect(bundle.attestations.map((a) => a.check_id)).toEqual([
        "receipt/final-gates",
        "receipt/plan-review",
        "receipt/premise-gate",
        "receipt/understand-scope",
      ]);
      for (const att of bundle.attestations) {
        expect(att.verdict).toBe("pass");
        expect(att.pack).toBe("policy-receipt@2");
        expect(att.evidence.kind).toBe("inline");
        expect(att.legacy_receipt?.issue).toBe("ABC-42");
        expect((await verifyAttestationIntegrity(att)).ok).toBe(true);
      }

      // 2. Bearer token set WITHOUT explicit store URL must fail closed (never hit a default host)
      const noUrl = await evaluateGates({
        cwd: dir,
        policyPath: "gates.yaml",
        issue: "ABC-42",
        env: { GATES_RECEIPT_TOKEN: "test-read-bearer" },
      });
      expect(noUrl.verdict).toBe("fail");
      expect(noUrl.attestations[0]?.evidence.diagnostics?.[0]?.code).toBe("receipt_source_missing");

      // 3. 3xx redirect refused on authenticated receipt fetch
      mode = "redirect";
      const redirected = await evaluateGates({
        cwd: dir,
        policyPath: "gates.yaml",
        issue: "ABC-42",
        receiptStoreUrl: `http://127.0.0.1:${port}`,
        env: { GATES_RECEIPT_TOKEN: "test-read-bearer" },
      });
      expect(redirected.verdict).toBe("fail");
      expect(redirected.attestations[0]?.evidence.diagnostics?.[0]?.code).toBe("receipt_store_failed");

      // 4. Wrong issue returned by store fails closed
      mode = "wrong-issue";
      const wrongIssue = await evaluateGates({
        cwd: dir,
        policyPath: "gates.yaml",
        issue: "ABC-42",
        receiptStoreUrl: `http://127.0.0.1:${port}`,
        env: { GATES_RECEIPT_TOKEN: "test-read-bearer" },
      });
      expect(wrongIssue.verdict).toBe("fail");
      expect(wrongIssue.attestations[0]?.evidence.diagnostics?.[0]?.code).toBe("receipt_store_failed");

      // 5. Tampered artifact.copy fails closed
      mode = "bad-copy";
      const badCopy = await evaluateGates({
        cwd: dir,
        policyPath: "gates.yaml",
        issue: "ABC-42",
        receiptStoreUrl: `http://127.0.0.1:${port}`,
        env: { GATES_RECEIPT_TOKEN: "test-read-bearer" },
      });
      expect(badCopy.verdict).toBe("fail");
      const scopeAtt = badCopy.attestations.find((a) => a.check_id === "receipt/understand-scope");
      expect(scopeAtt?.evidence.diagnostics?.[0]?.code).toBe("receipt_tampered");
    } finally {
      await new Promise<void>((r) => server.close(() => r()));
      rmSync(dir, { recursive: true, force: true });
    }
  });

  // admits: boundary-io: exercises zero-SaaS local JSON receipt files/directories, check-pack@1 receipt-verify with ES256 MandateStamp JWKS verification, and refusal of gate-attestation@2 impersonation.
  test("evaluates local JSON receipt directories and check-pack@1 receipt-verify with Tier-2 MandateStamp JWKS", async () => {
    const base = join(process.cwd(), ".scratch");
    mkdirSync(base, { recursive: true });
    const dir = mkdtempSync(join(base, "receipt-local-"));
    try {
      const receiptsDir = join(dir, ".gates", "receipts");
      mkdirSync(receiptsDir, { recursive: true });
      const scopeReceipt = await buildReceipt("understand-scope", "ABC-77", "# Local Scope");
      const { stamp, jwks } = await signMandateStamp("mandate:gate:skip?gate=sdk-check");
      const skipReceipt = await buildReceipt("sdk-check", "ABC-77", "# Skipped", {
        schema: "gate-receipt@v3",
        verdict: "SKIPPED",
        mandate: stamp,
      });
      writeFileSync(join(receiptsDir, "01-scope.json"), JSON.stringify(scopeReceipt));
      writeFileSync(join(receiptsDir, "02-skip.json"), JSON.stringify(skipReceipt));
      writeFileSync(join(dir, "jwks.json"), JSON.stringify(jwks));

      writeFileSync(
        join(dir, "receipt-pack.yaml"),
        `schema: check-pack@1
pack: workflow-receipts@1
checks:
  - id: workflow-receipts/scope
    kind: receipt-verify
    gate: understand-scope
    receipt_path: .gates/receipts
  - id: workflow-receipts/sdk
    kind: receipt-verify
    gate: sdk-check
    receipt_path: .gates/receipts
    jwks_path: jwks.json
    expected_org_id: org_01J00000000000000000000001
    expected_issuer: https://mandate.example
    require_human_grant: true
`,
      );

      const bundle = await evaluateGates({
        cwd: dir,
        packs: ["./receipt-pack.yaml"],
        issue: "ABC-77",
        actor: "offline-runner",
      });
      expect(bundle.verdict).toBe("pass");
      expect(bundle.attestations.find((a) => a.check_id === "workflow-receipts/scope")?.verdict).toBe("pass");
      const sdkAtt = bundle.attestations.find((a) => a.check_id === "workflow-receipts/sdk");
      expect(sdkAtt?.verdict).toBe("waived");
      expect(sdkAtt?.mandate_proof?.kid).toBe("stamp-key-1");

      // Passing a gate-attestation@2 file instead of gate-receipt@v2 fails closed
      const fakeAtt = await emitAttestation({
        subject_sha: "abcdef1234567890",
        check_id: "receipt/understand-scope",
        pack: "policy-receipt@2",
        verdict: "pass",
        actor: "forger",
        evidence: { kind: "inline", summary: "not a receipt" },
      });
      const attFile = join(dir, "fake-receipt.json");
      writeFileSync(attFile, JSON.stringify(fakeAtt));
      writeFileSync(
        join(dir, "gates.yaml"),
        `schema: gates-policy@2
rules:
  - id: require-scope
    when: { always: true }
    require: ["receipt:understand-scope"]
`,
      );
      const rejected = await evaluateGates({
        cwd: dir,
        policyPath: "gates.yaml",
        issue: "ABC-77",
        receiptsPath: attFile,
      });
      expect(rejected.verdict).toBe("fail");
      expect(rejected.attestations[0]?.evidence.diagnostics?.[0]?.code).toBe("receipt_tampered");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
