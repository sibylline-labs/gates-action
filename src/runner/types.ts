/**
 * Shared execution types across src/runner/ and src/packs/.
 */

import type {
  AttestationVerdict,
  GateAttestationEvidence,
  MandateProofRef,
} from "../core/attestation";

export interface CheckRunContext {
  readonly cwd: string;
  readonly subjectSha: string;
  readonly actor: string;
  readonly changedFiles: ReadonlyArray<string>;
  readonly branch?: string;
  readonly onboardingUrl?: string;
  readonly mandateProofPath?: string;
  readonly env: Readonly<Record<string, string | undefined>>;
}

export interface CheckExecutionResult {
  readonly verdict: AttestationVerdict;
  readonly evidence: GateAttestationEvidence;
  readonly mandateProof?: MandateProofRef;
  readonly waiverReason?: string;
}
