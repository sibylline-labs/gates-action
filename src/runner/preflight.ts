/**
 * Decides, for each required check, whether a signed record stands in for running it. The parts join
 * as `addressCheck` -> `verifySignedAttestation` -> `attestedSkip`. Every doubt means the check runs.
 */

import { resolve } from "node:path";
import { parseAttestationTrust, type PinnedTrust } from "../core/attestation-trust";
import { attestedSkip, isAttestedSkip, verifySignedAttestation, type AttestedSkip, type VerifiedSignedAttestation } from "../core/attestation-verify";
import { auditSeedFromEnv, sampledForAudit } from "../core/audit-seed";
import type { ShellCheckDefinition } from "../core/check-pack";
import { isGatesError, type GatesErrorCode } from "../core/errors";
import { matchesGlobList } from "../core/glob";
import type { ResolvedCheckRequirement } from "../core/policy";
import { TIER1_SURFACES, type AcceptAttestation } from "../core/policy-attestation";
import { loadAttestationRecords } from "./attest-records";
import { addressCheck, type CheckAddress } from "./check-address";
import { runCommand } from "./exec";
import type { resolvePlan } from "./resolve-plan";
import { readTrustFile } from "./trust-file";

/** Why a check runs, most telling first: the first one any record produced is reported. */
const REASONS = [
  "verdict_not_pass", "sampled_audit", "signer_revoked", "tier_too_low", "expired", "env_digest_mismatch",
  "inputs_sha_mismatch", "signer_untrusted", "signature_invalid", "attestation_tampered", "attestation_invalid",
  "check_mismatch", "not_attested", "no_skip_policy", "trust_unpinned", "dirty_tree", "inputs_unresolved",
] as const satisfies ReadonlyArray<GatesErrorCode>;
export type MissReason = (typeof REASONS)[number];
const CHANGED_PATHS_MAX = 10;

export interface Miss {
  readonly action: "run";
  readonly reason: MissReason;
  readonly detail?: string;
  /** Inputs that differ from the attested commit, escaped, at most ten. */
  readonly changed_paths?: ReadonlyArray<string>;
  /** The passing record an audit is checking. */
  readonly prior?: { readonly attestation_sha: string; readonly subject_sha: string };
}

export interface Preflight {
  readonly outcomes: ReadonlyMap<string, AttestedSkip | Miss>;
  readonly warnings: ReadonlyArray<string>;
}

type Resolved = Awaited<ReturnType<typeof resolvePlan>>;
export interface PreflightOptions {
  readonly skipAttested?: string;
  readonly baseRef?: string;
  readonly surfaces?: ReadonlyArray<string>;
}

export const describeSkip = (skip: AttestedSkip): string =>
  `SKIP (attested ${skip.verified_tier.split(":")[0]}) from ${skip.attested_from} record ${skip.attestation_sha}`;

export const describeMiss = (missed: Miss): string =>
  `RUN (${missed.reason}${missed.changed_paths !== undefined ? `: ${missed.changed_paths.join(", ")}` : ""})`;

const miss = (reason: MissReason, extra: Omit<Miss, "action" | "reason"> = {}): Miss => ({ action: "run", reason, ...extra });

/** The pinned signers. Only a base ref's copy counts, so a change cannot name its own signer. */
function loadTrust(resolved: Resolved, baseRef: string | undefined): PinnedTrust | string {
  const path = resolved.policy?.attestation_trust;
  const trustFiles = resolved.judging?.trustFiles;
  if (!baseRef || trustFiles === undefined) return "no base ref holds the policy";
  if (path === undefined) return "the policy names no attestation_trust file";
  const file = readTrustFile(path, { cwd: resolved.cwd, subjectSha: "", actor: "", changedFiles: [], env: resolved.env, trustFiles });
  if (!file.ok) return file.error;
  try {
    return parseAttestationTrust(file.data);
  } catch (error) {
    if (isGatesError(error)) return error.message;
    throw error;
  }
}

function changedPaths(resolved: Resolved, check: ShellCheckDefinition, address: CheckAddress, from: string): Pick<Miss, "changed_paths" | "detail"> {
  const res = runCommand(["git", "diff", "--name-only", "--no-renames", "-z", "--end-of-options", from, address.subject_sha, "--"], {
    cwd: resolved.cwd,
    env: resolved.env,
    timeoutMs: 30_000,
    raw: true,
  });
  if (res.status !== 0) return { detail: `the attested commit ${from} is not in this clone` };
  const inputs = new Set(address.files.map((f) => f.path));
  const globs = check.inputs?.paths ?? [];
  const workspace = check.inputs?.workspace_package;
  const changed = res.stdout
    .split("\0")
    .filter((path) => path !== "" && (inputs.has(path) || matchesGlobList(globs, path) || (workspace !== undefined && path.startsWith(`${workspace}/`))));
  if (changed.length === 0) return { detail: "no input file differs: the check definition, or a removed dependency, does" };
  // A path is the change author's text and ends up in logs and step summaries.
  return { changed_paths: changed.slice(0, CHANGED_PATHS_MAX).map((path) => JSON.stringify(path).slice(1, -1)) };
}

interface Candidates {
  readonly resolved: Resolved;
  readonly req: ResolvedCheckRequirement;
  readonly check: ShellCheckDefinition;
  readonly accept: AcceptAttestation;
  readonly pinned: PinnedTrust;
  readonly address: CheckAddress;
  readonly records: ReadonlyArray<unknown>;
}

async function judge({ resolved, req, check, accept, pinned, address, records }: Candidates, tier1: boolean): Promise<AttestedSkip | Miss> {
  const now = Math.floor(Date.now() / 1000);
  const reasons = new Set<MissReason>();
  let skip: AttestedSkip | undefined;
  let stale: { readonly from: string; readonly at: string } | undefined;
  for (const raw of records) {
    const named = raw as { check_id?: unknown; pack?: unknown } | null;
    if (named?.check_id !== req.check_id || named.pack !== req.pack) continue;
    const result = await verifySignedAttestation(raw, pinned.trust, { now });
    if (!result.ok) {
      reasons.add(result.code);
      continue;
    }
    const verified: VerifiedSignedAttestation = result.verified;
    const { attestation, mandate_proof } = verified;
    const names = [attestation.attestation_sha, verified.iss, mandate_proof?.chain_digest, mandate_proof?.root_digest];
    if (names.some((name) => name !== undefined && pinned.revoked.has(name))) {
      reasons.add("signer_revoked");
      continue;
    }
    // A signed failure on these very inputs outweighs any pass on them.
    const sameAddress = attestation.inputs_sha === address.inputs_sha && attestation.env_digest === address.env_digest;
    if (sameAddress && attestation.verdict !== "pass") return miss("verdict_not_pass");
    const decision = attestedSkip(verified, {
      check_id: req.check_id,
      pack: req.pack,
      inputs_sha: address.inputs_sha,
      env_digest: address.env_digest,
      min_tier: tier1 && accept.min_tier === "tier-c" ? "tier-b" : accept.min_tier,
      ...(accept.max_age_seconds !== undefined ? { max_age: { seconds: accept.max_age_seconds, now } } : {}),
    });
    if (isAttestedSkip(decision)) {
      skip = decision;
      continue;
    }
    reasons.add(decision.reason);
    if (decision.reason === "inputs_sha_mismatch" && (stale === undefined || attestation.signed_at > stale.at)) {
      stale = { from: attestation.subject_sha, at: attestation.signed_at };
    }
  }
  if (skip !== undefined) {
    if (accept.sample_rerun_rate === 0) return skip;
    const seed = auditSeedFromEnv(resolved.env);
    const subject = { check_id: req.check_id, inputs_sha: address.inputs_sha, subject_sha: address.subject_sha };
    if (seed !== null && !(await sampledForAudit(seed, accept.sample_rerun_rate, subject))) return skip;
    return miss("sampled_audit", {
      prior: { attestation_sha: skip.attestation_sha, subject_sha: skip.attested_from },
      ...(seed === null ? { detail: "no CI run to seed the sample, so every audited check runs" } : {}),
    });
  }
  const reason = REASONS.find((candidate) => reasons.has(candidate)) ?? "not_attested";
  return miss(reason, reason === "inputs_sha_mismatch" && stale !== undefined ? changedPaths(resolved, check, address, stale.from) : {});
}

export async function preflightChecks(resolved: Resolved, options: PreflightOptions): Promise<Preflight> {
  const loaded = options.skipAttested !== undefined ? loadAttestationRecords(resolve(resolved.cwd, options.skipAttested)) : { records: [], warnings: [] };
  const trust = loadTrust(resolved, options.baseRef);
  const tier1Run = (options.surfaces ?? []).some((tag) => TIER1_SURFACES.includes(tag));
  const outcomes = new Map<string, AttestedSkip | Miss>();
  const decide = async (req: ResolvedCheckRequirement): Promise<AttestedSkip | Miss> => {
    const def = resolved.checkDefs.get(req.check_id)?.def;
    const accept = req.accept_attestation;
    if (accept === undefined || accept.no_skip || req.mandate !== undefined || req.receipt !== undefined) return miss("no_skip_policy");
    if (def?.kind !== "shell" || def.inputs === undefined) return miss("no_skip_policy", { detail: "only a shell check with inputs can be skipped" });
    if (typeof trust === "string") return miss("trust_unpinned", { detail: trust });
    let address: CheckAddress;
    try {
      address = await addressCheck(resolved.cwd, def, resolved.env);
    } catch (error) {
      if (isGatesError(error) && (error.code === "dirty_tree" || error.code === "inputs_unresolved")) {
        return miss(error.code, { detail: error.message });
      }
      throw error;
    }
    return judge({ resolved, req, check: def, accept, pinned: trust, address, records: loaded.records }, tier1Run);
  };
  for (const req of resolved.plan) outcomes.set(req.check_id, await decide(req));
  return { outcomes, warnings: loaded.warnings };
}
