/** `gates plan`: what a run would skip and what it would run, without running anything. */

import { isAttestedSkip } from "../core/attestation-verify";
import { canonicalJson, sha256Hex } from "../core/canonical";
import { assertHostedUrl, type HostedOptions } from "./hosted-io";
import { describeSkip, preflightChecks } from "./preflight";
import { resolvePlan, type EvaluateGatesOptions } from "./resolve-plan";

export interface PlannedCheck {
  readonly check_id: string;
  readonly pack: string;
  readonly decision: "skip" | "run";
  /** A miss reason, or `attested`. */
  readonly reason: string;
  readonly sampled: boolean;
  /** What a record of this check is matched on. Absent when no record could stand in for it. */
  readonly inputs_sha?: string;
  readonly env_digest?: string;
  readonly detail?: string;
  readonly changed_paths?: ReadonlyArray<string>;
}

export interface GatesPlan {
  readonly schema: "gates-plan@1";
  readonly subject_sha: string;
  readonly policy_sha?: string;
  readonly checks: ReadonlyArray<PlannedCheck>;
  readonly plan_sha: string;
  readonly warnings: ReadonlyArray<string>;
}

export async function planGates(
  options: EvaluateGatesOptions & { readonly skipAttested?: string; readonly hosted?: HostedOptions },
): Promise<GatesPlan> {
  if (options.hosted !== undefined) assertHostedUrl(options.hosted);
  const resolved = await resolvePlan(options);
  const { outcomes, addresses, warnings } = await preflightChecks(resolved, options);
  const checks = resolved.plan.map((req): PlannedCheck => {
    const outcome = outcomes.get(req.check_id)!;
    const address = addresses.get(req.check_id);
    const base = {
      check_id: req.check_id,
      pack: req.pack,
      ...(address !== undefined ? { inputs_sha: address.inputs_sha, env_digest: address.env_digest } : {}),
    };
    if (isAttestedSkip(outcome)) return { ...base, decision: "skip", reason: "attested", sampled: false, detail: describeSkip(outcome) };
    const { reason, detail, changed_paths } = outcome;
    return {
      ...base,
      decision: "run",
      reason,
      sampled: reason === "sampled_audit",
      ...(detail !== undefined ? { detail } : {}),
      ...(changed_paths !== undefined ? { changed_paths } : {}),
    };
  });
  const body = {
    schema: "gates-plan@1" as const,
    subject_sha: resolved.gitCtx.subjectSha,
    ...(resolved.policySha !== undefined ? { policy_sha: resolved.policySha } : {}),
    checks,
  };
  return { ...body, plan_sha: await sha256Hex(canonicalJson(body)), warnings };
}
