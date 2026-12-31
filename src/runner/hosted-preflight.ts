/**
 * What the hosted cache adds to a preflight: more untrusted records, and failures it knows of.
 * A lookup that cannot be read adds nothing, so every check it asked about runs.
 */

import type { PinnedTrust } from "../core/attestation-trust";
import type { HostedTarget } from "../core/attestation-hosted";
import { GatesError } from "../core/errors";
import { runCommand } from "./exec";
import { fetchJwks, lookupAttestations, type HostedOptions } from "./hosted-io";

export interface HostedAnswer {
  readonly record?: unknown;
  /** Why the cache had no record to give. */
  readonly miss?: string;
}

export interface HostedPreflight {
  /** By check id. */
  readonly answers: ReadonlyMap<string, HostedAnswer>;
  readonly trust: PinnedTrust;
  readonly warnings: ReadonlyArray<string>;
}

/** `owner/name` of the repository being checked, lower-cased, or `null` when it cannot be told. */
export function currentRepository(cwd: string, env: Readonly<Record<string, string | undefined>>): string | null {
  let name = env.GITHUB_REPOSITORY;
  if (!name) {
    const res = runCommand(["git", "remote", "get-url", "origin"], { cwd, env, timeoutMs: 10_000 });
    // `https://host/owner/name(.git)` or `user@host:owner/name(.git)`.
    name = res.status === 0 ? /^(?:[a-z+]+:\/\/[^/]+\/|[^/:]+:)([^/]+\/[^/]+?)(?:\.git)?\/?$/.exec(res.stdout.trim())?.[1] : undefined;
  }
  return name !== undefined && /^[\w.-]+\/[\w.-]+$/.test(name) ? name.toLowerCase() : null;
}

/** The trust file may name the issuer's key set by URL; it is read once here, for this run only. */
async function resolveIssuerKeys(pinned: PinnedTrust, timeoutMs: number | undefined): Promise<PinnedTrust | string> {
  const { issuer } = pinned.trust;
  if (issuer?.jwks_url === undefined) return pinned;
  const reply = await fetchJwks(issuer.jwks_url, timeoutMs);
  if (!reply.ok) return `issuer key set not read (${reply.detail})`;
  return { ...pinned, trust: { ...pinned.trust, issuer: { ...issuer, jwks: reply.value } } };
}

export async function consultHostedCache(
  hosted: HostedOptions,
  pinned: PinnedTrust,
  targets: ReadonlyArray<HostedTarget>,
): Promise<HostedPreflight> {
  const answers = new Map<string, HostedAnswer>();
  const warnings: Array<string> = [];
  const unavailable = (detail: string): void => {
    const message = `attestation_cache_unavailable: ${detail}`;
    if (hosted.requireCache) throw new GatesError("attestation_cache_unavailable", `${message}; --require-cache is set`);
    warnings.push(`${message}; running the ${targets.length} check(s) it was asked about`);
  };
  if (targets.length === 0) return { answers, trust: pinned, warnings };

  let trust = pinned;
  const resolved = await resolveIssuerKeys(pinned, hosted.timeoutMs);
  if (typeof resolved === "string") unavailable(resolved);
  else trust = resolved;

  const reply = await lookupAttestations(hosted, targets);
  if (!reply.ok) unavailable(`hosted lookup failed (${reply.detail})`);
  else if (reply.value.some((r) => r.status === "miss" && r.reason === "usage_capped")) unavailable("hosted lookup is at its usage cap");
  else {
    for (const [i, result] of reply.value.entries()) {
      answers.set(targets[i]!.check_id, result.status === "hit" ? { record: result.attestation } : { miss: result.reason });
    }
  }
  return { answers, trust, warnings };
}
