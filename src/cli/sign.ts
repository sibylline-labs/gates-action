/** Builds the signer behind `gates eval --sign-key`. Keys and proofs are read before any check runs. */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createSigningKey, importSigningKey, mandateSigner, type AttestationSigner } from "../core/attestation-sign";
import { GatesError } from "../core/errors";
import { githubOidcSigner } from "../runner/github-oidc";

/** A fresh key that never leaves the process. Only a GitHub OIDC token can vouch for one. */
const EPHEMERAL = "ephemeral";

export interface SignOptions {
  readonly keyPath: string;
  readonly proofPath?: string;
  readonly tier?: "tier-b" | "tier-c";
}

function readJson(path: string, what: string): unknown {
  try {
    return JSON.parse(readFileSync(path, "utf8")) as unknown;
  } catch {
    // The parser's message can quote the file, and the file can be a private key.
    throw new GatesError("invalid_arguments", `Cannot read ${what} as JSON: ${path}`);
  }
}

export async function loadSigner(
  options: SignOptions,
  cwd: string,
  env: Readonly<Record<string, string | undefined>>,
): Promise<() => Promise<AttestationSigner>> {
  const key = options.keyPath === EPHEMERAL ? await createSigningKey() : await importSigningKey(readJson(resolve(cwd, options.keyPath), "--sign-key"));
  if (options.proofPath !== undefined) {
    const proof = readJson(resolve(cwd, options.proofPath), "--sign-proof") as Readonly<Record<string, unknown>>;
    const signer = await mandateSigner(key, proof, options.tier !== undefined ? { tier: options.tier } : {});
    return async () => signer;
  }
  if (!env.ACTIONS_ID_TOKEN_REQUEST_URL) {
    throw new GatesError("oidc_token_unavailable", "Signing needs --sign-proof, or a GitHub Actions job with id-token: write");
  }
  return () => githubOidcSigner(key, env);
}
