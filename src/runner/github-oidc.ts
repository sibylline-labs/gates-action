/** Asks the GitHub Actions runner for an OIDC token that names one signing key as its audience. */

import { HeraHttp } from "@sibylline-labs/hera/http";
import * as Effect from "effect/Effect";
import { jwkThumbprintUri } from "../core/attestation-credential";
import { oidcSigner, type AttestationSigner, type SigningKey } from "../core/attestation-sign";
import { GatesError } from "../core/errors";
import { MAX_JWS_LENGTH } from "../core/mandate-crypto";

const TOKEN_TIMEOUT_MS = 20_000;
const TOKEN_REPLY_MAX_BYTES = 64 * 1024;

export async function requestGithubOidcToken(audience: string, env: Readonly<Record<string, string | undefined>> = process.env): Promise<string> {
  const refuse = (detail: string): GatesError => new GatesError("oidc_token_unavailable", detail);
  const { ACTIONS_ID_TOKEN_REQUEST_URL: rawUrl, ACTIONS_ID_TOKEN_REQUEST_TOKEN: bearer } = env;
  if (!rawUrl || !bearer) throw refuse("The job has no OIDC access: give it the id-token: write permission");
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw refuse("The runner's token URL is malformed");
  }
  const loopback = url.hostname === "127.0.0.1" || url.hostname === "localhost";
  if (url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) throw refuse("The runner's token URL is not https");
  url.searchParams.set("audience", audience);

  const exchange = HeraHttp.requestBytes({
    url: url.toString(),
    headers: { authorization: `Bearer ${bearer}`, accept: "application/json" },
    redirect: "refuse",
    timeoutMs: TOKEN_TIMEOUT_MS,
    maxBytes: TOKEN_REPLY_MAX_BYTES,
  }).pipe(Effect.map((res) => (res.status === 200 ? new TextDecoder().decode(res.bytes) : "")));
  // The reply can hold a credential, so no failure repeats it.
  const body = await Effect.runPromise(exchange).catch(() => "");
  let token: unknown;
  try {
    token = (JSON.parse(body) as { value?: unknown } | null)?.value;
  } catch {
    token = undefined;
  }
  if (typeof token !== "string" || token.length === 0 || token.length > MAX_JWS_LENGTH) throw refuse("The runner returned no usable OIDC token");
  return token;
}

/** A Tier-B signer for this job. The token lives five minutes, so build it when the check has finished. */
export async function githubOidcSigner(key: SigningKey, env: Readonly<Record<string, string | undefined>> = process.env): Promise<AttestationSigner> {
  return oidcSigner(key, await requestGithubOidcToken(await jwkThumbprintUri(key.jwk), env));
}
