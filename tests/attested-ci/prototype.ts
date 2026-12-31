/**
 * Stands in for a command that skips attested checks: the shipped parts, joined the way a command
 * must join them. It lives in `tests/` because the policy opt-in that has to guard a real skip does
 * not exist yet, so no shipped command may offer one.
 */

import type { AttestationTrust } from "../../src/core/attestation-provenance";
import { attestedSkip, isAttestedSkip, verifySignedAttestation } from "../../src/core/attestation-verify";
import type { ShellCheckDefinition } from "../../src/core/check-pack";
import { isGatesError } from "../../src/core/errors";
import { addressCheck, type CheckAddress } from "../../src/runner/check-address";
import { runShellCheck } from "../../src/runner/shell-check";

export interface Outcome {
  readonly action: "skip" | "run";
  /** Why it ran, or the commit whose result it used. */
  readonly because: string;
  readonly verdict: string;
}

/** Skip the check when a record allows it, otherwise run it. Every doubt means run it. */
export async function evalSkipAttested(
  cwd: string,
  pack: string,
  check: ShellCheckDefinition,
  records: ReadonlyArray<unknown>,
  trust: AttestationTrust,
  now: number,
): Promise<Outcome> {
  const run = (because: string): Outcome => {
    const { verdict } = runShellCheck(check, { cwd, subjectSha: "", actor: "attested-ci", changedFiles: [], env: process.env });
    return { action: "run", because, verdict };
  };
  let address: CheckAddress;
  try {
    address = await addressCheck(cwd, check);
  } catch (error) {
    return run(isGatesError(error) ? error.code : "unknown");
  }
  let because = "not_attested";
  for (const raw of records) {
    const result = await verifySignedAttestation(raw, trust, { now });
    if (!result.ok) {
      because = result.code;
      continue;
    }
    const { inputs_sha, env_digest } = address;
    const decision = attestedSkip(result.verified, { check_id: check.id, pack, inputs_sha, env_digest, min_tier: "tier-b" });
    if (isAttestedSkip(decision)) return { action: decision.action, because: decision.attested_from, verdict: "pass" };
    because = decision.reason;
  }
  return run(because);
}
