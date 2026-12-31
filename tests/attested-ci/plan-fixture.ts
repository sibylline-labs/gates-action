/**
 * Builds a two-check repository whose base commit pins a test-only passkey, plus a signing key and
 * a `mandate-proof@1` for it outside the repository. The CLI tests and the CI plan job share it.
 */

import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { normalizeP256PublicJwk } from "../../src/core/mandate-crypto";
import { FakePasskey } from "./fakes";

const check = (name: string) => ({
  id: `unit/${name}`,
  kind: "shell",
  command: ["node", `${name}/test.js`],
  inputs: { paths: [`${name}/**`], env_profile: { runtime: ["node"] } },
});

const POLICY = `schema: gates-policy@2
attestation_trust: trust.json
packs: [pack.json]
rules:
  - id: units
    require:
      - check: unit/app
        accept_attestation: { min_tier: tier-c }
      - check: unit/lib
        accept_attestation: { min_tier: tier-c }
`;

export function git(repo: string, ...args: ReadonlyArray<string>): string {
  const res = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { cwd: repo, encoding: "utf8" });
  if (res.status !== 0) throw new Error(res.stderr);
  return res.stdout.trim();
}

export function write(root: string, path: string, text: string): void {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
}

export interface PlanFixture {
  readonly repo: string;
  readonly keyPath: string;
  readonly proofPath: string;
}

export async function buildPlanFixture(root: string, policy = POLICY): Promise<PlanFixture> {
  const repo = join(root, "repo");
  const passkey = await FakePasskey.create();
  const pair = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"])) as CryptoKeyPair;
  const privateJwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  const jwk = normalizeP256PublicJwk(await crypto.subtle.exportKey("jwk", pair.publicKey))!;
  const iat = Math.floor(Date.now() / 1000) - 5;
  const proof = await passkey.proof({ privateKey: pair.privateKey, jwk, kid: "holder" }, { iat });
  write(root, "key.json", JSON.stringify(privateJwk));
  write(root, "proof.json", JSON.stringify(proof));
  write(repo, "gates.yaml", policy);
  write(repo, "pack.json", JSON.stringify({ schema: "check-pack@1", pack: "fixture@1", checks: [check("app"), check("lib")] }));
  write(repo, "trust.json", JSON.stringify(passkey.trust()));
  for (const name of ["app", "lib"]) write(repo, `${name}/test.js`, "process.exit(0);\n");
  git(repo, "init", "-q");
  git(repo, "add", "--all", "--", ".");
  git(repo, "commit", "-q", "-m", "fixture");
  return { repo, keyPath: join(root, "key.json"), proofPath: join(root, "proof.json") };
}

if (import.meta.main) {
  const root = process.argv[2];
  if (root === undefined) throw new Error("usage: plan-fixture.ts <directory>");
  await buildPlanFixture(root);
}
