import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { getBuiltinPack, runBuiltinCheck } from "../../src/packs/index";

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const HEAD = "0123456789abcdef0123456789abcdef01234567";
const SPEND = "3228bb86e33dcd31daf58c62ee910c50f56be7440c3725353de3f0b7853335f5";
const PRIVATE = "af4901b950afea6afad2a2069fd5a1cffbcff4472d5f20dc4560402785153640";
const HANDLER = "dst-coverage/obligations-covered";

const obligation = (obligationId: string, kind: string) => ({
  schema: "pragma-dst-obligation@1",
  obligationId,
  kind,
  service: "svc",
  subject: "Subject",
  minSeedsCi: 250,
  minSeedsNightly: 10000,
});
const result = (obligationId: string, over: Record<string, unknown> = {}) => ({
  obligationId,
  kind: "value-conservation",
  status: "pass",
  seedsRun: 250,
  seedRange: { start: 0, count: 250 },
  regressionSeedsPassed: [],
  durationMs: 1,
  ...over,
});
const OBLIGATIONS = {
  obligations: [obligation(SPEND, "value-conservation"), obligation(PRIVATE, "private-field-non-interference")],
};
const attest = (results: unknown[], commitSha = HEAD) => ({
  schema: "dst-attestation@1",
  commitSha,
  suiteHash: "f".repeat(64),
  results,
});

function repo(files: Record<string, unknown | string>): string {
  const cwd = mkdtempSync(join(tmpdir(), "gates-dst-"));
  dirs.push(cwd);
  for (const [name, body] of Object.entries(files)) {
    mkdirSync(dirname(join(cwd, name)), { recursive: true });
    writeFileSync(join(cwd, name), typeof body === "string" ? body : JSON.stringify(body));
  }
  return cwd;
}
const full = () => [result(SPEND), result(PRIVATE, { kind: "private-field-non-interference" })];

async function run(cwd: string, config: Record<string, unknown> = {}) {
  return runBuiltinCheck(HANDLER, config, { cwd, subjectSha: HEAD, actor: "test", changedFiles: [], env: {} });
}
const codes = (r: Awaited<ReturnType<typeof run>>) => (r.evidence.diagnostics ?? []).map((d) => d.code);

describe("packs/dst-coverage obligations-covered", () => {
  // admits: boundary-io: green path reads real JSON from disk, in both the bare and pragma-check-wrapped input shapes.
  test("passes when every obligation carries a fresh passing attestation", async () => {
    const wrapped = repo({ "dst/obligations.json": OBLIGATIONS, "dst/attestation.json": { attestation: attest(full()) } });
    expect((await run(wrapped)).verdict).toBe("pass");
    const bare = repo({ "o.json": OBLIGATIONS.obligations, "a.json": attest(full()) });
    expect((await run(bare, { obligations: "o.json", attestation: "a.json" })).verdict).toBe("pass");
  });

  // admits: boundary-io: red path: an attestation that omits an obligation entirely (stale or absent run).
  test("fails when an obligation has no attestation result", async () => {
    const r = await run(repo({ "dst/obligations.json": OBLIGATIONS, "dst/attestation.json": attest([result(SPEND)]) }));
    expect(r.verdict).toBe("fail");
    expect(codes(r)).toEqual(["dst-obligation-missing"]);
    expect(r.evidence.diagnostics?.[0]?.message).toContain(PRIVATE);
  });

  // admits: boundary-io: one input per failure axis (seeds, commit, status); each must independently fail closed with its own slug.
  test("fails on too few seeds, a stale commit, and a non-pass status", async () => {
    const files = (results: unknown[], sha = HEAD) => repo({ "dst/obligations.json": OBLIGATIONS, "dst/attestation.json": attest(results, sha) });
    const seeds = await run(files([result(SPEND, { seedsRun: 249 }), full()[1]]));
    expect(codes(seeds)).toEqual(["dst-seeds-insufficient"]);
    const stale = await run(files(full(), "f".repeat(40)));
    expect(codes(stale)).toEqual(["dst-commit-mismatch"]);
    const failed = await run(files([result(SPEND, { status: "fail" }), full()[1]]));
    expect(codes(failed)).toEqual(["dst-status-not-pass"]);
    const override = await run(files(full(), "f".repeat(40)), { expected_sha: "F".repeat(40) });
    expect(override.verdict).toBe("pass");
  });

  // admits: boundary-io: a duplicate result must not let a passing entry mask a failing one for the same obligation.
  test("a passing duplicate does not mask a failing result", async () => {
    const r = await run(repo({ "dst/obligations.json": OBLIGATIONS, "dst/attestation.json": attest([...full(), result(SPEND, { status: "fail" })]) }));
    expect(codes(r)).toEqual(["dst-status-not-pass"]);
  });

  // admits: boundary-io: missing, malformed, wrong-schema, and out-of-repo inputs all fail closed instead of passing vacuously.
  test("fails closed on unreadable or invalid inputs", async () => {
    expect(codes(await run(repo({})))).toEqual(["dst-input-unreadable"]);
    const badJson = repo({ "dst/obligations.json": "{nope", "dst/attestation.json": attest([]) });
    expect(codes(await run(badJson))).toEqual(["dst-input-unreadable"]);
    const wrongSchema = repo({ "dst/obligations.json": OBLIGATIONS, "dst/attestation.json": { ...attest(full()), schema: "dst-attestation@2" } });
    expect(codes(await run(wrongSchema))).toEqual(["dst-input-unreadable"]);
    const badObligation = repo({ "dst/obligations.json": { obligations: [{ ...OBLIGATIONS.obligations[0], minSeedsCi: 0 }] }, "dst/attestation.json": attest([]) });
    expect(codes(await run(badObligation))).toEqual(["dst-input-unreadable"]);
    const escape = repo({ "dst/obligations.json": OBLIGATIONS, "dst/attestation.json": attest(full()) });
    expect(codes(await run(escape, { attestation: "../outside.json" }))).toEqual(["dst-input-unreadable"]);
  });

  // admits: registry-wiring: pack must resolve by id or `gates eval --pack dst-coverage@1` fails with unknown_pack.
  test("registers dst-coverage@1", () => {
    expect(getBuiltinPack("dst-coverage@1")?.checks.map((c) => c.id)).toEqual([HANDLER]);
  });
});
