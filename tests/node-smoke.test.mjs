import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { gzipSync } from "node:zlib";

// admits: boundary-io: proves bundled dist/gates.mjs runs natively under Node >= 20 with zero Bun runtime or node_modules installation.
test("bundled dist/gates.mjs runs natively on Node >= 20", () => {
  const help = spawnSync(process.execPath, ["dist/gates.mjs", "--help"], {
    cwd: process.cwd(),
    encoding: "utf8",
  });
  assert.equal(help.status, 0);
  assert.match(help.stdout, /Composable Gates v2 CLI/);

  const packs = spawnSync(process.execPath, ["dist/gates.mjs", "packs", "--json"], {
    cwd: process.cwd(),
    encoding: "utf8",
  });
  assert.equal(packs.status, 0);
  const parsed = JSON.parse(packs.stdout);
  assert.equal(parsed[0].pack, "launch-readiness@1");

  const scratch = join(process.cwd(), ".scratch");
  mkdirSync(scratch, { recursive: true });
  const dir = mkdtempSync(join(scratch, "node-smoke-"));
  try {
    const outPath = join(dir, "att.json");
    const evalRes = spawnSync(
      process.execPath,
      [
        "dist/gates.mjs",
        "eval",
        "--pack",
        "launch-readiness@1",
        "--check",
        "launch-readiness/public-cli-parity",
        "--check",
        "launch-readiness/zero-internal-leak",
        "--format",
        "json",
        "--out",
        outPath,
      ],
      { cwd: process.cwd(), encoding: "utf8" },
    );
    assert.equal(evalRes.status, 0, evalRes.stderr || evalRes.stdout);
    const bundle = JSON.parse(evalRes.stdout);
    assert.equal(bundle.verdict, "pass");

    const verify = spawnSync(process.execPath, ["dist/gates.mjs", "verify-attestation", outPath], {
      cwd: process.cwd(),
      encoding: "utf8",
    });
    assert.equal(verify.status, 0, verify.stderr || verify.stdout);
    assert.match(verify.stdout, /^PASS/);

    // Verify stored receipt policy evaluation (with gzip artifact.copy) natively on Node >= 20
    const receiptPolicy = join(dir, "gates.yaml");
    const receiptFile = join(dir, "receipts.json");
    const body = Buffer.from("# Node Smoke Scope\n");
    const bodySha = createHash("sha256").update(body).digest("hex");
    writeFileSync(
      receiptPolicy,
      "schema: gates-policy@2\nrules:\n  - id: wf\n    when: { always: true }\n    require:\n      - receipt:understand-scope\n",
    );
    writeFileSync(
      receiptFile,
      JSON.stringify({
        schema: "gate-receipt@v2",
        gate: "understand-scope",
        issue: "ABC-20",
        verdict: "PASS",
        actor: "node-smoke",
        recorded_at: "2026-12-10T00:00:00.000Z",
        artifact: {
          _tag: "file",
          path: "scope.md",
          sha256: bodySha,
          copy: { encoding: "gzip+base64", content: gzipSync(body).toString("base64"), bytes: body.byteLength },
        },
        evidence: [],
      }),
    );
    const receiptEval = spawnSync(
      process.execPath,
      [
        "dist/gates.mjs",
        "eval",
        "--cwd",
        dir,
        "--policy",
        "gates.yaml",
        "--issue",
        "ABC-20",
        "--receipts",
        "receipts.json",
        "--format",
        "json",
      ],
      { cwd: process.cwd(), encoding: "utf8" },
    );
    assert.equal(receiptEval.status, 0, receiptEval.stderr || receiptEval.stdout);
    const receiptBundle = JSON.parse(receiptEval.stdout);
    assert.equal(receiptBundle.verdict, "pass");
    assert.equal(receiptBundle.attestations[0].check_id, "receipt/understand-scope");

    // Verify linear:extension v1 PR comment emission natively on Node >= 20
    const prCommentRes = spawnSync(
      process.execPath,
      [
        "dist/gates.mjs",
        "eval",
        "--cwd",
        dir,
        "--policy",
        "gates.yaml",
        "--issue",
        "ABC-20",
        "--receipts",
        "receipts.json",
        "--format",
        "pr-comment",
        "--agent",
        "opencode",
        "--model",
        "gemini-4-neon",
      ],
      { cwd: process.cwd(), encoding: "utf8" },
    );
    assert.equal(prCommentRes.status, 0, prCommentRes.stderr || prCommentRes.stdout);
    assert.match(prCommentRes.stdout, /## Composable Gates v2 — PASS/);
    const extMatch = /<!-- linear:extension (\{[^\n]*\}) -->/.exec(prCommentRes.stdout);
    assert.ok(extMatch, "expected linear:extension HTML comment block");
    const extJson = JSON.parse(extMatch[1]);
    assert.equal(extJson.version, 1);
    assert.equal(extJson.plugins[0].agent, "opencode");
    assert.equal(extJson.plugins[1].plugin, "riskScore");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
