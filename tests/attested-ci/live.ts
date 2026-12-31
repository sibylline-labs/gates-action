/**
 * The skip loop on a real runner, split over two jobs.
 *
 *   live.ts sign <record.json>     run this repository's core tests, sign, bind the key to an OIDC token
 *   live.ts verify <record.json>   on another runner, skip, then force five re-runs
 *
 * The public key travels as a job output, apart from the record it verifies. The OIDC token stays
 * in memory: only named claims are printed.
 */

import { appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { GateAttestationV3 } from "../../src/core/attestation-v3";
import { base64UrlDecode, utf8Decode, utf8Encode } from "../../src/core/canonical";
import { commitAll, sh } from "./digest";
import { FakeAttestationSigner, type TrustedKey } from "./fakes";
import type { CheckTarget } from "./git-inputs";
import { evalSign, evalSkipAttested, type RunReason } from "./prototype";

const ISSUER = "https://token.actions.githubusercontent.com";
const TARGET: CheckTarget = {
  check_id: "unit/core",
  pack: "live-probe@1",
  command: ["bun", "test", "tests/core"],
  paths: ["src/**", "tests/core/**", "package.json", "bun.lock", "tsconfig.json"],
  runtimes: ["bun"],
  env_allowlist: ["TZ", "NODE_ENV"],
};
const now = (): number => Math.floor(Date.now() / 1000);

const decode = (segment: string): Record<string, unknown> => JSON.parse(utf8Decode(base64UrlDecode(segment)!)!) as Record<string, unknown>;

/** Ask GitHub for a token whose audience is our key's thumbprint, then verify that token. */
async function bindKeyToWorkflow(kid: string): Promise<void> {
  const { ACTIONS_ID_TOKEN_REQUEST_URL: url, ACTIONS_ID_TOKEN_REQUEST_TOKEN: bearer } = process.env;
  if (!url || !bearer) throw new Error("this job has no id-token permission");
  const started = performance.now();
  const res = await fetch(`${url}&audience=${encodeURIComponent(kid)}`, { headers: { Authorization: `Bearer ${bearer}` } });
  if (!res.ok) throw new Error(`token request returned ${res.status}`);
  const [header, payload, signature] = ((await res.json()) as { value: string }).value.split(".") as [string, string, string];
  const minted = performance.now();
  const { keys } = (await (await fetch(`${ISSUER}/.well-known/jwks`)).json()) as { keys: Array<JsonWebKey & { kid: string }> };
  const jwk = keys.find((k) => k.kid === decode(header).kid);
  if (jwk === undefined) throw new Error("no issuer key matches the token");
  const alg = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
  const key = await crypto.subtle.importKey("jwk", jwk, alg, false, ["verify"]);
  const valid = await crypto.subtle.verify(alg, key, base64UrlDecode(signature)!, utf8Encode(`${header}.${payload}`));
  const claims = decode(payload);
  const names = ["iss", "sub", "repository", "job_workflow_ref", "workflow_ref", "ref", "event_name", "runner_environment"];
  console.log("oidc", JSON.stringify({
    request_host: new URL(url).host,
    signature_valid: valid,
    audience_is_key: claims.aud === kid,
    sha_is_checkout: claims.sha === sh(process.cwd(), "git", "rev-parse", "HEAD"),
    lifetime_seconds: (claims.exp as number) - (claims.iat as number),
    mint_ms: Math.round(minted - started),
    verify_ms: Math.round(performance.now() - minted),
    ...Object.fromEntries(names.map((name) => [name, claims[name] ?? null])),
  }));
  if (!valid || claims.aud !== kid || claims.iss !== ISSUER) throw new Error("the token does not bind this key");
}

async function sign(out: string): Promise<void> {
  const signer = await FakeAttestationSigner.create({ iss: ISSUER, runner_class: "tier-b:oidc-runner" });
  await bindKeyToWorkflow(signer.trusted.kid);
  const res = await evalSign(process.cwd(), TARGET, signer, now());
  if (!res.ok) throw new Error(`refused to sign: ${res.reason}`);
  const { subject_sha, inputs_sha, env_digest, verdict } = res.attestation;
  console.log("signed", JSON.stringify({ subject_sha, inputs_sha, env_digest, verdict }));
  if (verdict !== "pass") throw new Error(res.attestation.evidence.stderr ?? "check failed");
  writeFileSync(out, JSON.stringify(res.attestation));
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `trusted=${JSON.stringify(signer.trusted)}\n`);
}

async function verify(path: string): Promise<void> {
  const record = JSON.parse(readFileSync(path, "utf8")) as GateAttestationV3;
  const trust = [JSON.parse(process.env.TRUSTED_KEY!) as TrustedKey];
  const work = mkdtempSync(join(tmpdir(), "live-"));
  let unexpected = 0;
  const scenario = async (name: string, expected: RunReason | "skip", edit: (repo: string) => unknown): Promise<void> => {
    const repo = join(work, name.replaceAll(" ", "-"));
    sh(process.cwd(), "git", "clone", "-q", process.cwd(), repo);
    sh(repo, "bun", "install", "--frozen-lockfile", "--silent");
    const presented = (edit(repo) as GateAttestationV3 | undefined) ?? record;
    const got = await evalSkipAttested(repo, TARGET, [presented], trust, now());
    const outcome = got.action === "skip" ? "skip" : got.reason;
    if (outcome !== expected || got.verdict !== "pass") unexpected += 1;
    console.log("scenario", JSON.stringify({ name, expected, ...got }));
  };
  const input = "src/core/canonical.ts";
  try {
    await scenario("unchanged", "skip", () => undefined);
    await scenario("unrelated commit", "skip", (repo) => (appendFileSync(join(repo, "README.md"), "\n"), commitAll(repo, "unrelated")));
    await scenario("one byte in an imported file", "inputs_sha_mismatch", (repo) => (appendFileSync(join(repo, input), "\n"), commitAll(repo, "one byte")));
    await scenario("tampered signature", "signature_invalid", () => {
      const at = record.signature.jws.lastIndexOf(".") + 1;
      const jws = record.signature.jws;
      return { ...record, signature: { ...record.signature, jws: `${jws.slice(0, at)}${jws[at] === "A" ? "B" : "A"}${jws.slice(at + 1)}` } };
    });
    await scenario("dirty tree", "dirty_tree", (repo) => appendFileSync(join(repo, input), "\n"));
    await scenario("hidden dirty tree", "dirty_tree", (repo) => (sh(repo, "git", "update-index", "--assume-unchanged", input), appendFileSync(join(repo, input), "\n")));
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  if (unexpected > 0) throw new Error(`${unexpected} scenario(s) did not match`);
}

const [mode, file] = process.argv.slice(2);
if (mode === "sign" && file !== undefined) await sign(file);
else if (mode === "verify" && file !== undefined) await verify(file);
else throw new Error("usage: live.ts sign|verify <record.json>");
