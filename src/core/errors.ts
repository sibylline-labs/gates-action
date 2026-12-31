/**
 * Stable error code catalog and structured GatesError type.
 * Every code listed in GATES_ERROR_CODES must have a matching `### <code>` heading
 * in docs/ERRORS.md (enforced by scripts/check-hygiene.ts).
 */

import { redact } from "./redact";

export const GATES_ERROR_CODES = [
  "invalid_arguments",
  "policy_not_found",
  "policy_too_large",
  "policy_invalid",
  "policy_base_unresolved",
  "policy_widened",
  "pack_not_found",
  "pack_too_large",
  "pack_invalid",
  "unknown_pack",
  "unknown_check",
  "attestation_invalid",
  "attestation_tampered",
  "signature_invalid",
  "signer_untrusted",
  "expired",
  "check_mismatch",
  "inputs_sha_mismatch",
  "env_digest_mismatch",
  "tier_too_low",
  "verdict_not_pass",
  "dirty_tree",
  "inputs_unresolved",
  "trust_invalid",
  "trust_unpinned",
  "not_attested",
  "no_skip_policy",
  "signer_revoked",
  "sampled_audit",
  "attestation_audit_mismatch",
  "oidc_token_unavailable",
  "attestation_cache_unavailable",
  "attestation_upload_failed",
  "check_failed",
  "check_timeout",
  "ast_grep_unavailable",
  "http_url_invalid",
  "http_probe_failed",
  "mandate_proof_missing",
  "mandate_verification_failed",
  "mandate_pin_missing",
  "cli_binary_missing",
  "cli_parity_failed",
  "clean_room_failed",
  "internal_leak_detected",
  "onboarding_url_missing",
  "onboarding_probe_failed",
  "receipt_issue_missing",
  "receipt_source_missing",
  "receipt_store_failed",
  "receipt_missing",
  "receipt_tampered",
  "receipt_verdict_failed",
  "linear_extension_invalid",
  "v1_token_missing",
] as const;

export type GatesErrorCode = (typeof GATES_ERROR_CODES)[number];

export class GatesError extends Error {
  readonly code: GatesErrorCode;
  readonly exitCode: number;
  readonly details?: Readonly<Record<string, unknown>>;

  constructor(
    code: GatesErrorCode,
    message: string,
    options?: {
      readonly exitCode?: number;
      readonly details?: Readonly<Record<string, unknown>>;
    },
  ) {
    super(redact(message).text);
    this.name = "GatesError";
    this.code = code;
    this.exitCode = options?.exitCode ?? (code === "invalid_arguments" ? 2 : 1);
    if (options?.details !== undefined) {
      this.details = options.details;
    }
  }
}

export function isGatesError(value: unknown): value is GatesError {
  return value instanceof GatesError;
}

export interface SafeErrorSummary {
  readonly code: string;
  readonly name: string;
  readonly message: string;
  readonly exitCode: number;
}

/**
 * Produce a redacted, secret-safe error summary (never echoes raw caught error text
 * without redaction, and preserves stable code + error name).
 */
export function toSafeErrorSummary(error: unknown): SafeErrorSummary {
  if (isGatesError(error)) {
    return {
      code: error.code,
      name: error.name,
      message: redact(error.message).text,
      exitCode: error.exitCode,
    };
  }
  if (error instanceof Error) {
    return {
      code: "check_failed",
      name: error.name || "Error",
      message: redact(error.message).text,
      exitCode: 1,
    };
  }
  return {
    code: "check_failed",
    name: "UnknownError",
    message: "Unexpected non-error failure",
    exitCode: 1,
  };
}
