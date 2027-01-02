import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runCli } from "../../src/cli/main";
import type { GateAttestationV3 } from "../../src/core/attestation-v3";
import { attestCheck } from "../../src/runner/attest-check";
import { planGates, type GatesPlan } from "../../src/runner/plan";
import { FakeIssuer } from "../attested-ci/fakes";
import { buildPlanFixture, git, write, type PlanFixture } from "../attested-ci/plan-fixture";

const TOKEN = "test-token";

interface Target {
  readonly check_id: string;
  readonly inputs_sha: string;
  readonly env_digest: string;
}

/** The `gates-attestations/v1` upload and lookup, over loopback. */
class FakeHosted {
  readonly records: Array<GateAttestationV3> = [];
  readonly reports: Array<Record<string, unknown>> = [];
  readonly requests: Array<{ path: string; authorization: string | null; targets: number }> = [];
  revoked = false;
  refuseReports = false;
  fault: { readonly status: number; readonly code: string } | "hang" | "usage_capped" | "redirect" | undefined;
  jwks: unknown;
  private readonly server = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: (request) => this.handle(request) });

  get url(): string {
    return `http://127.0.0.1:${this.server.port}`;
  }
  stop(): void {
    void this.server.stop(true);
  }

  private async handle(request: Request): Promise<Response> {
    const path = new URL(request.url).pathname;
    const body = request.method === "POST" ? ((await request.json()) as { targets?: Array<Target>; attestations?: Array<GateAttestationV3> }) : {};
    this.requests.push({ path, authorization: request.headers.get("authorization"), targets: body.targets?.length ?? 0 });
    if (path === "/jwks.json") return Response.json(this.jwks);
    if (this.fault === "hang") return new Promise<Response>(() => {});
    if (this.fault === "redirect") return Response.redirect(`${this.url}/elsewhere`, 307);
    if (typeof this.fault === "object") return Response.json({ code: this.fault.code }, { status: this.fault.status });
    if (path === "/v1/gates/attestations" && (body as { schema?: string }).schema === "gate-audit-mismatch@1") {
      if (this.refuseReports) return Response.json({ code: "invalid_request" }, { status: 400 });
      this.reports.push(body as Record<string, unknown>);
      return Response.json({ contract: "gates-attestations/v1", accepted: 0, duplicates: 0 });
    }
    if (path === "/v1/gates/attestations") {
      this.records.push(...body.attestations!);
      return Response.json({ contract: "gates-attestations/v1", accepted: body.attestations!.length, duplicates: 0 }, { status: 201 });
    }
    const results = body.targets!.map((t) => {
      const miss = (reason: string) => ({ check_id: t.check_id, status: "miss", reason });
      if (this.fault === "usage_capped") return miss("usage_capped");
      const found = this.records.find((r) => r.check_id === t.check_id && r.inputs_sha === t.inputs_sha && r.env_digest === t.env_digest);
      if (found === undefined) return miss("not_found");
      if (this.revoked) return miss("signer_revoked");
      return { check_id: t.check_id, status: "hit", verified_tier: "tier-c:local-delegated", attestation: found };
    });
    return Response.json({ contract: "gates-attestations/v1", results });
  }
}

let root: string;
let fx: PlanFixture;
let hosted: FakeHosted;

beforeEach(async () => {
  const scratch = join(process.cwd(), ".scratch");
  mkdirSync(scratch, { recursive: true });
  root = mkdtempSync(join(scratch, "hosted-cache-"));
  fx = await buildPlanFixture(root);
  hosted = new FakeHosted();
});
afterEach(() => {
  hosted.stop();
  rmSync(root, { recursive: true, force: true });
});

const env = (extra: Record<string, string> = {}): Record<string, string> => ({
  PATH: process.env.PATH!,
  HOME: process.env.HOME!,
  GITHUB_REPOSITORY: "acme/repo",
  ...extra,
});

async function cli(args: ReadonlyArray<string>, extraEnv: Record<string, string> = {}) {
  const out: Array<string> = [];
  const err: Array<string> = [];
  const code = await runCli(args, { stdout: (l) => out.push(l), stderr: (l) => err.push(l), cwd: fx.repo, env: env(extraEnv) });
  return { code, out: out.join("\n"), err: err.join("\n") };
}

const BASE = ["--policy", "gates.yaml", "--base", "HEAD"] as const;
const cache = (): ReadonlyArray<string> => ["--api-url", hosted.url, "--token", TOKEN];

const upload = async (extra: ReadonlyArray<string> = cache()) =>
  cli(["eval", ...BASE, "--check", "unit/app", "--sign-key", fx.keyPath, "--sign-proof", fx.proofPath, ...extra]);

async function plan(extra: ReadonlyArray<string> = cache(), extraEnv: Record<string, string> = {}) {
  const result = await cli(["plan", ...BASE, "--json", ...extra], extraEnv);
  const checks = result.code === 0 ? (JSON.parse(result.out) as GatesPlan).checks : [];
  return { ...result, checks: Object.fromEntries(checks.map((c) => [c.check_id, c])) };
}

describe("hosted attestation cache", () => {
  // admits: integration: the whole loop, so that a revoked signer stops skipping on the next run.
  test("upload, then a hit skips, then revocation forces a re-run", async () => {
    const signed = await upload();
    expect({ code: signed.code, err: signed.err }).toEqual({ code: 0, err: "" });
    expect(hosted.records.map((r) => r.check_id)).toEqual(["unit/app"]);

    const hit = await plan();
    expect(hit.checks["unit/app"]!.decision).toBe("skip");
    expect(hit.checks["unit/lib"]!).toMatchObject({ decision: "run", reason: "not_attested" });
    const evaluated = await cli(["eval", ...BASE, ...cache()]);
    expect(evaluated.code).toBe(0);
    expect(evaluated.out).toContain("SKIP (attested tier-c)");
    expect(hosted.requests.every((r) => r.authorization === `Bearer ${TOKEN}`)).toBe(true);

    hosted.revoked = true;
    expect((await plan()).checks["unit/app"]!).toMatchObject({ decision: "run", reason: "signer_revoked" });
  });

  // admits: integration: an unreadable cache must run the checks, and --require-cache must not.
  test.each([
    ["503", { status: 503, code: "mandate_unavailable" }],
    ["429", { status: 429, code: "rate_limited" }],
    ["402", { status: 402, code: "usage_cap_reached" }],
    ["usage cap", "usage_capped" as const],
    ["redirect", "redirect" as const],
  ])("%s warns and runs, and fails closed with --require-cache", async (_name, fault) => {
    await upload();
    hosted.fault = fault;
    const degraded = await cli(["eval", ...BASE, ...cache()]);
    expect(degraded.code).toBe(0);
    expect(degraded.err).toContain("attestation_cache_unavailable");
    expect(degraded.out).not.toContain("SKIP (");
    const required = await cli(["eval", ...BASE, ...cache(), "--require-cache"]);
    expect(required.code).toBe(1);
    expect(required.err).toContain("attestation_cache_unavailable");
    expect(hosted.requests.some((r) => r.path === "/elsewhere")).toBe(false);
  });

  // admits: integration: the exit code of a degraded run is the checks' own.
  test("a degraded run still fails a failing check", async () => {
    write(fx.repo, "lib/test.js", "process.exit(1);\n");
    git(fx.repo, "commit", "-q", "-am", "break");
    hosted.fault = { status: 503, code: "x" };
    expect((await cli(["eval", ...BASE, ...cache()])).code).toBe(1);
  });

  // admits: integration: a server that never answers must not hang or skip.
  test("a timeout is a miss", async () => {
    await upload();
    hosted.fault = "hang";
    const result = await planGates({
      cwd: fx.repo,
      policyPath: "gates.yaml",
      baseRef: "HEAD",
      env: env(),
      hosted: { apiUrl: hosted.url, token: TOKEN, timeoutMs: 100 },
    });
    expect(result.checks.map((c) => c.decision)).toEqual(["run", "run"]);
    expect(result.warnings.join()).toContain("timed out");
  });

  // admits: integration: a hit is only as good as its signature, checked here.
  test("a hit whose signature does not verify runs", async () => {
    await upload();
    const record = hosted.records[0]!;
    const jws = record.signature.jws.replace(/.{8}$/, (tail) => (tail.startsWith("A") ? "BBBBBBBB" : "AAAAAAAA"));
    hosted.records[0] = { ...record, signature: { ...record.signature, jws } };
    expect((await plan()).checks["unit/app"]!).toMatchObject({ decision: "run", reason: "signature_invalid" });
  });

  // admits: integration: the server cannot check a Mandate's repository, so this client must.
  test("a Mandate for another repository does not count", async () => {
    await upload();
    const other = await plan(cache(), { GITHUB_REPOSITORY: "acme/other" });
    expect(other.checks["unit/app"]!).toMatchObject({ decision: "run", reason: "signer_untrusted" });
    git(fx.repo, "remote", "add", "origin", "git@github.com:Acme/Repo.git");
    expect((await plan(cache(), { GITHUB_REPOSITORY: "" })).checks["unit/app"]!.decision).toBe("skip");
  });

  // admits: integration: a token must never leave for a host the caller did not name.
  test.each([
    ["a token without a URL", ["--token", TOKEN], 2],
    ["a URL without a token", ["--api-url", "https://api.example"], 2],
    ["--require-cache alone", ["--require-cache"], 2],
    ["plain http to another host", ["--api-url", "http://api.example", "--token", TOKEN], 1],
    ["credentials in the URL", ["--api-url", "https://a:b@api.example", "--token", TOKEN], 1],
  ])("refuses %s before anything runs", async (_name, flags, code) => {
    for (const command of ["plan", "eval"]) {
      expect((await cli([command, ...BASE, ...flags])).code).toBe(code);
    }
    expect(hosted.requests).toEqual([]);
  });

  // admits: integration: unset configuration must make no request, whatever the environment holds.
  test("without flags nothing is sent", async () => {
    const result = await cli(["eval", ...BASE], { GATES_RECEIPT_TOKEN: TOKEN, GATES_API_URL: hosted.url });
    expect(result.code).toBe(0);
    expect(hosted.requests).toEqual([]);
  });

  // admits: integration: a failed upload must not turn a passing run red.
  test("a failed upload only warns", async () => {
    hosted.fault = { status: 422, code: "attestation_signer_untrusted" };
    const result = await upload();
    expect(result.code).toBe(0);
    expect(result.err).toContain("attestation_upload_failed");
    expect(result.err).toContain("attestation_signer_untrusted");
  });

  // admits: integration: a PR job signs nothing, so this report is the only way the server hears of a mismatch.
  test("an unsigned audit that fails is reported, and a refused report only warns", async () => {
    write(fx.repo, "gates.yaml", readFileSync(join(fx.repo, "gates.yaml"), "utf8").replace("min_tier: tier-c", "min_tier: tier-c, sample_rerun_rate: 1"));
    git(fx.repo, "commit", "-q", "-am", "audit");
    await upload();
    const flaky = join(root, "bin");
    write(flaky, "node", `#!/bin/sh\n[ "$1" = "--version" ] && exec "${Bun.which("node")}" --version\nexit 1\n`);
    chmodSync(join(flaky, "node"), 0o755);
    const audit = () => cli(["eval", ...BASE, ...cache()], { PATH: `${flaky}:${process.env.PATH}` });

    expect((await audit()).code).toBe(1);
    expect(hosted.reports).toEqual([
      expect.objectContaining({ check_id: "unit/app", pack: "fixture@1", prior_attestation_sha: hosted.records[0]!.attestation_sha, inputs_sha: hosted.records[0]!.inputs_sha }),
    ]);

    hosted.refuseReports = true;
    const refused = await audit();
    expect(refused.code).toBe(1);
    expect(refused.err).toContain("audit mismatch of unit/app not reported (HTTP 400");
  });

  // admits: integration: a key set named by URL is read once, without the bearer, and only for the cache.
  test("jwks_url is read once per run and trusts its issuer", async () => {
    const issuer = await FakeIssuer.create();
    hosted.jwks = issuer.trust.issuer!.jwks;
    writeFileSync(
      join(fx.repo, "trust.json"),
      JSON.stringify({ org_id: "org_a", issuer: { iss: FakeIssuer.ISS, jwks_url: `${hosted.url}/jwks.json` } }),
    );
    git(fx.repo, "commit", "-q", "-am", "pin issuer");
    for (const name of ["app", "lib"]) {
      const check = { id: `unit/${name}`, kind: "shell" as const, command: ["node", `${name}/test.js`], inputs: { paths: [`${name}/**`], env_profile: { runtime: ["node" as const] } } };
      hosted.records.push(await attestCheck({ cwd: fx.repo, pack: "fixture@1", check, actor: "t", signer: () => issuer.signer(), env: env() }));
    }
    const hit = await plan();
    expect(Object.values(hit.checks).map((c) => c.decision)).toEqual(["skip", "skip"]);
    const keyReads = hosted.requests.filter((r) => r.path === "/jwks.json");
    expect(keyReads).toEqual([{ path: "/jwks.json", authorization: null, targets: 0 }]);
  });
});
