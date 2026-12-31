/**
 * The hosted cache flags shared by `eval` and `plan`. The bearer comes only from what these flags
 * name: no environment variable is read unless `--token-env` names it.
 */

import { GatesError } from "../core/errors";
import type { HostedOptions } from "../runner/hosted-io";

export interface HostedCliArgs {
  readonly apiUrl?: string;
  readonly token?: string;
  readonly tokenEnv?: string;
  readonly requireCache?: boolean;
}

export const HOSTED_VALUE_FLAGS: Readonly<Record<string, "apiUrl" | "token" | "tokenEnv">> = {
  "--api-url": "apiUrl",
  "--token": "token",
  "--token-env": "tokenEnv",
};

export const HOSTED_HELP_TEXT = `  --api-url <url>              Hosted attestation cache (https). Needs --token or --token-env
  --token <token>              Bearer for --api-url: gates:read to look up, gates:attest to upload
  --token-env <name>           Read the bearer from this environment variable instead
  --require-cache              Exit 1 when the hosted cache cannot be read, instead of running checks`;

/** The hosted settings, `undefined` when none was asked for. Half a setting is refused. */
export function hostedOptions(args: HostedCliArgs, env: Readonly<Record<string, string | undefined>>): HostedOptions | undefined {
  const { apiUrl, token, tokenEnv, requireCache = false } = args;
  if (apiUrl === undefined && token === undefined && tokenEnv === undefined && !requireCache) return undefined;
  const refuse = (detail: string): never => {
    throw new GatesError("invalid_arguments", detail);
  };
  if (token !== undefined && tokenEnv !== undefined) refuse("Give --token or --token-env, not both");
  const bearer = (token ?? (tokenEnv === undefined ? undefined : env[tokenEnv]))?.trim();
  if (apiUrl === undefined || apiUrl === "") return refuse("--token and --require-cache need --api-url; a token is never sent to a default host");
  if (!bearer) return refuse(tokenEnv !== undefined ? `--token-env ${tokenEnv} is unset or empty` : "--api-url needs --token or --token-env");
  return { apiUrl, token: bearer, ...(requireCache ? { requireCache } : {}) };
}
