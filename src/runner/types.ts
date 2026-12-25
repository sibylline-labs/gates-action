/**
 * Shared execution types across src/runner/ and src/packs/.
 */

import type {
  AttestationVerdict,
  GateAttestationEvidence,
  LegacyReceiptBridge,
  MandateProofRef,
} from "../core/attestation";
import type { GatesErrorCode } from "../core/errors";
import type { ParsedReceiptCollection, PolicyReceiptsConfig } from "../core/receipt";

export type ReceiptCacheEntry =
  | { readonly ok: true; readonly collection: ParsedReceiptCollection }
  | { readonly ok: false; readonly code: GatesErrorCode; readonly detail: string };

export interface CheckRunContext {
  readonly cwd: string;
  readonly subjectSha: string;
  readonly actor: string;
  readonly changedFiles: ReadonlyArray<string>;
  readonly branch?: string;
  readonly onboardingUrl?: string;
  readonly mandateProofPath?: string;
  readonly issue?: string;
  readonly receiptsPath?: string;
  readonly receiptStoreUrl?: string;
  readonly receiptDefaults?: PolicyReceiptsConfig;
  readonly receiptCache?: Map<string, ReceiptCacheEntry>;
  /** Signing-key files as the base ref holds them, by policy path; they replace the working tree's copies. */
  readonly trustFiles?: ReadonlyMap<string, string | null>;
  readonly env: Readonly<Record<string, string | undefined>>;
}

export interface CheckExecutionResult {
  readonly verdict: AttestationVerdict;
  readonly evidence: GateAttestationEvidence;
  readonly mandateProof?: MandateProofRef;
  /** The raw stamp a passing receipt carried, for callers that hold it to a narrower scope. */
  readonly mandateStamp?: Readonly<Record<string, unknown>>;
  readonly waiverReason?: string;
  readonly legacyReceipt?: LegacyReceiptBridge;
}
