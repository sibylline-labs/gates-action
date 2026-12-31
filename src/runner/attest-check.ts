/** Runs an addressed `shell` check and signs what it found. */

import type { AttestationSigner } from "../core/attestation-sign";
import { signAttestation } from "../core/attestation-sign";
import { emitAttestationV3, formatUtcSeconds, type GateAttestationV3 } from "../core/attestation-v3";
import { ATTESTATION_MAX_AGE_SECONDS } from "../core/attestation-verify";
import type { ShellCheckDefinition } from "../core/check-pack";
import { GatesError } from "../core/errors";
import { addressCheck, addressedRun } from "./check-address";
import { runShellCheck } from "./shell-check";

export interface AttestCheckOptions {
  /** The repository root. */
  readonly cwd: string;
  readonly pack: string;
  readonly check: ShellCheckDefinition;
  readonly actor: string;
  /** Called once the check has finished, so a short-lived identity token is not spent waiting for it. */
  readonly signer: () => AttestationSigner | Promise<AttestationSigner>;
  readonly env?: Readonly<Record<string, string | undefined>>;
  /** Epoch seconds, for tests. */
  readonly now?: () => number;
  readonly lifetimeSeconds?: number;
}

/**
 * The tree must equal `HEAD`, with the same address, before and after the run. A failing check is
 * signed as failing. An edit made and undone during the run is not seen: only an isolated runner rules it out.
 */
export async function attestCheck(options: AttestCheckOptions): Promise<GateAttestationV3> {
  const { cwd, pack, check, actor } = options;
  const env = options.env ?? process.env;
  const address = await addressCheck(cwd, check, env);
  const run = addressedRun(check, env);
  const result = runShellCheck(run.check, { cwd, subjectSha: address.subject_sha, actor, changedFiles: [], env: run.env });
  const after = await addressCheck(cwd, check, env);
  if (after.subject_sha !== address.subject_sha || after.inputs_sha !== address.inputs_sha || after.env_digest !== address.env_digest) {
    throw new GatesError("dirty_tree", "The commit or the environment changed while the check ran");
  }
  const signer = await options.signer();
  const now = options.now?.() ?? Math.floor(Date.now() / 1000);
  const record = await emitAttestationV3({
    subject_sha: address.subject_sha,
    inputs_sha: address.inputs_sha,
    env_digest: address.env_digest,
    check_id: check.id,
    pack,
    verdict: result.verdict,
    actor,
    evidence: result.evidence,
    signed_at: formatUtcSeconds(now),
    expires_at: formatUtcSeconds(now + (options.lifetimeSeconds ?? ATTESTATION_MAX_AGE_SECONDS[signer.runner_class])),
  });
  return signAttestation(record, signer);
}
