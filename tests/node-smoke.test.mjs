import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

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
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
