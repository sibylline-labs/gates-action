/**
 * `accept_attestation`: the only thing in a policy that lets a signed record stand in for running a
 * check. A requirement without it is never skipped.
 */

import type { MinimumTier } from "./attestation-verify";
import { GatesError } from "./errors";
import type { PolicyRule } from "./policy";

/** Surfaces a locally delegated signer can never vouch for. */
export const TIER1_SURFACES: ReadonlyArray<string> = ["auth", "secrets", "migrations", "signing", "billing"];

export interface AcceptAttestation {
  readonly min_tier: MinimumTier;
  readonly max_age_seconds?: number;
  readonly sample_rerun_rate: number;
  readonly no_skip: boolean;
}

export type AcceptanceOrder = "tighter" | "wider" | "same";

const KEYS: ReadonlySet<string> = new Set(["min_tier", "max_age_seconds", "sample_rerun_rate", "no_skip"]);
const TIERS: ReadonlyArray<MinimumTier> = ["tier-a", "tier-b", "tier-c"];
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export function parseAcceptAttestation(raw: unknown, ctx: string): AcceptAttestation {
  const refuse = (detail: string): never => {
    throw new GatesError("policy_invalid", `${ctx}.accept_attestation${detail}`);
  };
  if (!isRecord(raw)) return refuse(" must be an object");
  const unknown = Object.keys(raw).find((key) => !KEYS.has(key));
  if (unknown !== undefined) refuse(` has an unknown key ${JSON.stringify(unknown)}`);
  const { min_tier = "tier-b", max_age_seconds, sample_rerun_rate = 0, no_skip = false } = raw;
  if (!TIERS.includes(min_tier as MinimumTier)) refuse(".min_tier must be tier-a, tier-b or tier-c");
  if (max_age_seconds !== undefined && (!Number.isSafeInteger(max_age_seconds) || (max_age_seconds as number) <= 0)) {
    refuse(".max_age_seconds must be a positive integer");
  }
  if (typeof sample_rerun_rate !== "number" || !(sample_rerun_rate >= 0 && sample_rerun_rate <= 1)) {
    refuse(".sample_rerun_rate must be a number from 0 to 1");
  }
  if (typeof no_skip !== "boolean") refuse(".no_skip must be a boolean");
  return {
    min_tier: min_tier as MinimumTier,
    ...(max_age_seconds !== undefined ? { max_age_seconds: max_age_seconds as number } : {}),
    sample_rerun_rate: sample_rerun_rate as number,
    no_skip: no_skip as boolean,
  };
}

/** Two requirements on one check: the stricter of each field holds, and a missing block forbids skipping. */
export function mergeAcceptance(a: AcceptAttestation | undefined, b: AcceptAttestation | undefined): AcceptAttestation | undefined {
  if (a === undefined || b === undefined) return undefined;
  const ages = [a.max_age_seconds, b.max_age_seconds].filter((n): n is number => n !== undefined);
  return {
    min_tier: TIERS[Math.min(TIERS.indexOf(a.min_tier), TIERS.indexOf(b.min_tier))]!,
    ...(ages.length > 0 ? { max_age_seconds: Math.min(...ages) } : {}),
    sample_rerun_rate: Math.max(a.sample_rerun_rate, b.sample_rerun_rate),
    no_skip: a.no_skip || b.no_skip,
  };
}

/** How `head` moves what `base` accepted. Any loosened field makes it wider. */
export function orderAcceptance(base: AcceptAttestation | undefined, head: AcceptAttestation | undefined): AcceptanceOrder {
  const skips = (a: AcceptAttestation | undefined): a is AcceptAttestation => a !== undefined && !a.no_skip;
  if (!skips(head)) return skips(base) ? "tighter" : "same";
  if (!skips(base)) return "wider";
  const moves = [
    TIERS.indexOf(head.min_tier) - TIERS.indexOf(base.min_tier),
    (head.max_age_seconds ?? Infinity) === (base.max_age_seconds ?? Infinity) ? 0 : (head.max_age_seconds ?? Infinity) > (base.max_age_seconds ?? Infinity) ? 1 : -1,
    base.sample_rerun_rate - head.sample_rerun_rate,
  ];
  if (moves.some((m) => m > 0)) return "wider";
  return moves.some((m) => m < 0) ? "tighter" : "same";
}

/** What a rule accepts for each pack or check it names: all of that name's requirements together. */
export function acceptanceByName(rule: PolicyRule): ReadonlyMap<string, AcceptAttestation | undefined> {
  const out = new Map<string, AcceptAttestation | undefined>();
  for (const req of rule.require) {
    if (req.kind !== "pack" && req.kind !== "check") continue;
    const name = req.kind === "pack" ? req.pack : req.check;
    out.set(name, out.has(name) ? mergeAcceptance(out.get(name), req.accept_attestation) : req.accept_attestation);
  }
  return out;
}
