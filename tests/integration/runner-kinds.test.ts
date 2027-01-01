import { describe, expect, test } from "bun:test";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { verifyAttestationIntegrity } from "../../src/core/attestation";
import { base64UrlEncode, canonicalJson, sha256, sha256Base64Url, utf8Encode } from "../../src/core/canonical";
import { evaluateGates } from "../../src/runner/evaluate";
import { p1363ToDer } from "../fixtures/der";

async function writeValidMandateProof(filePath: string, jwksPath: string): Promise<void> {
  const pair = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"])) as CryptoKeyPair;
  const pub = (await crypto.subtle.exportKey("jwk", pair.publicKey)) as Record<string, string>;
  writeFileSync(jwksPath, JSON.stringify({ keys: [pub] }));
  const req = {
    request_id: "01J00000000000000000000777",
    iat: 1760000000,
    exp: 1999999999,
    max_depth: 1,
    max_uses: 5,
    scopes: ["mandate:work:admin?work_ref=github:acme/repo"],
    principal: { _tag: "member", member_id: "mem_01J00000000000000000000001" },
  };
  const digest = await sha256Base64Url(canonicalJson(req));
  const rpHash = await sha256("gates.example");
  const authData = new Uint8Array(37);
  authData.set(rpHash, 0);
  authData[32] = 0x05;
  const cdBytes = utf8Encode(JSON.stringify({ type: "webauthn.get", challenge: digest, origin: "https://gates.example" }));
  const cdHash = await sha256(cdBytes);
  const signed = new Uint8Array(authData.length + cdHash.length);
  signed.set(authData, 0);
  signed.set(cdHash, authData.length);
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, pair.privateKey, signed));
  writeFileSync(
    filePath,
    JSON.stringify({
      version: "mandate-proof@1",
      root: {
        request: req,
        public_key_jwk: { kty: "EC", crv: "P-256", x: pub.x!, y: pub.y! },
        webauthn: {
          rpId: "gates.example",
          credentialId: "cred-1",
          authenticatorData: base64UrlEncode(authData),
          clientDataJSON: base64UrlEncode(cdBytes),
          signature: base64UrlEncode(p1363ToDer(sig)),
        },
      },
      links: [],
    }),
  );
}

describe("integration/runner-kinds", () => {
  // admits: integration: executes evaluateGates end-to-end across a gates.yaml policy and a custom check-pack@1 exercising shell, ast-grep, http-probe, and mandate-verify simultaneously.
  test("evaluates shell, ast-grep, http-probe, and mandate-verify via gates.yaml and emits verified gate-attestation@2 bundle", async () => {
    const base = join(process.cwd(), ".scratch");
    mkdirSync(base, { recursive: true });
    const dir = mkdtempSync(join(base, "runner-kinds-"));
    const server = createServer((_req, res) => {
      res.writeHead(200, { "content-type": "text/plain" });
      res.end("healthy-service");
    });
    const port = await new Promise<number>((resolve) => {
      server.listen(0, "127.0.0.1", () => resolve((server.address() as AddressInfo).port));
    });

    try {
      mkdirSync(join(dir, "src"), { recursive: true });
      writeFileSync(join(dir, "src/app.ts"), "export const answer = 42;\n");
      await writeValidMandateProof(join(dir, "proof.json"), join(dir, "jwks.json"));

      writeFileSync(
        join(dir, "custom-pack.yaml"),
        `schema: check-pack@1
pack: demo-kinds@1
checks:
  - id: demo-kinds/shell-ok
    kind: shell
    command: ["node", "-e", "console.log('shell-ok')"]
  - id: demo-kinds/ast-no-eval
    kind: ast-grep
    inline_rules: |
      id: no-eval
      language: TypeScript
      severity: error
      message: Do not use eval
      rule:
        pattern: eval($$$)
    paths: ["src"]
  - id: demo-kinds/http-health
    kind: http-probe
    url: http://127.0.0.1:${port}/health
    expect_status: [200]
    expect_body_contains: ["healthy-service"]
  - id: demo-kinds/mandate-gate
    kind: mandate-verify
    proof_path: proof.json
    jwks_path: jwks.json
    required_scope: "mandate:work:admin?work_ref=github:acme/repo/pull/2"
    expected_rp_id: "gates.example"
    expected_origin: "https://gates.example"
`,
      );

      writeFileSync(
        join(dir, "gates.yaml"),
        `schema: gates-policy@2
packs:
  - ./custom-pack.yaml
rules:
  - id: all-four
    when:
      paths: ["src/**"]
    require:
      - demo-kinds@1
`,
      );

      const bundle = await evaluateGates({
        cwd: dir,
        policyPath: "gates.yaml",
        changedFiles: ["src/app.ts"],
        actor: "integration-test",
      });

      expect(bundle.verdict).toBe("pass");
      expect(bundle.attestations).toHaveLength(4);
      for (const att of bundle.attestations) {
        expect(att.verdict).toBe("pass");
        expect((await verifyAttestationIntegrity(att)).ok).toBe(true);
      }
      const mandateAtt = bundle.attestations.find((a) => a.check_id === "demo-kinds/mandate-gate");
      expect(mandateAtt?.mandate_proof?.kind).toBe("mandate-proof@1");

      // Introduce an eval() violation -> ast-grep check fails closed
      writeFileSync(join(dir, "src/app.ts"), "export const bad = eval('1+1');\n");
      const failed = await evaluateGates({
        cwd: dir,
        policyPath: "gates.yaml",
        changedFiles: ["src/app.ts"],
        actor: "integration-test",
      });
      expect(failed.verdict).toBe("fail");
      const astAtt = failed.attestations.find((a) => a.check_id === "demo-kinds/ast-no-eval");
      expect(astAtt?.verdict).toBe("fail");
      expect(astAtt?.evidence.diagnostics?.[0]?.code).toBe("no-eval");
    } finally {
      await new Promise<void>((r) => server.close(() => r()));
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
