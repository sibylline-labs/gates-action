/**
 * `gate-attestation@2` schema, deterministic content-addressed emitter,
 * self-verifying integrity checker, and lossless `gate-receipt@v3` bridge.
 */

import { canonicalJson, sha256Hex } from "./canonical";
import { GatesError } from "./errors";
import { redact, redactDeep } from "./redact";

export const GATE_ATTESTATION_SCHEMA = "gate-attestation@2" as const;
export const GATE_ATTESTATION_BUNDLE_SCHEMA = "gate-attestation-bundle@2" as const;
export const ATTESTATION_VERDICTS = ["pass", "fail", "waived"] as const;
export type AttestationVerdict = (typeof ATTESTATION_VERDICTS)[number];

export interface AttestationDiagnostic {
  readonly code: string;
  readonly severity: "error" | "warning" | "info";
  readonly message: string;
  readonly path?: string;
  readonly line?: number;
}

export interface GateAttestationEvidence {
  readonly kind: "check-output" | "inline" | "http-probe" | "ast-grep" | "mandate-verify" | "attested-skip";
  readonly summary: string;
  readonly details?: Readonly<Record<string, unknown>>;
  readonly diagnostics?: ReadonlyArray<AttestationDiagnostic>;
  readonly stdout?: string;
  readonly stderr?: string;
}

export interface MandateProofRef {
  readonly kind: "mandate-proof@1" | "mandate-stamp@1";
  readonly chain_digest: string;
  readonly root_digest?: string;
  readonly scope: string;
  readonly depth?: number;
  readonly kid?: string;
  readonly issuer?: string;
}

export interface LegacyReceiptBridge {
  readonly issue?: string;
  readonly user_impact?: "U0" | "U1" | "U2" | "U3";
  readonly rubrics?: ReadonlyArray<string>;
}

export interface GateAttestationV2 {
  readonly schema: typeof GATE_ATTESTATION_SCHEMA;
  readonly subject_sha: string;
  readonly check_id: string;
  readonly pack: string;
  readonly verdict: AttestationVerdict;
  readonly evidence_sha: string;
  readonly attestation_sha: string;
  readonly actor: string;
  readonly mandate_proof?: MandateProofRef;
  readonly evidence: GateAttestationEvidence;
  readonly policy_sha?: string;
  readonly rule_ids?: ReadonlyArray<string>;
  readonly waiver_reason?: string;
  readonly legacy_receipt?: LegacyReceiptBridge;
}

export interface GateAttestationBundle {
  readonly schema: typeof GATE_ATTESTATION_BUNDLE_SCHEMA;
  readonly subject_sha: string;
  readonly verdict: "pass" | "fail";
  readonly policy_sha?: string;
  readonly attestations: ReadonlyArray<GateAttestationV2>;
  readonly bundle_sha: string;
}

export interface EmitAttestationInput {
  readonly subject_sha: string;
  readonly check_id: string;
  readonly pack: string;
  readonly verdict: AttestationVerdict;
  readonly actor: string;
  readonly evidence: GateAttestationEvidence;
  readonly mandate_proof?: MandateProofRef;
  readonly policy_sha?: string;
  readonly rule_ids?: ReadonlyArray<string>;
  readonly waiver_reason?: string;
  readonly legacy_receipt?: LegacyReceiptBridge;
}

const SHA256_RE = /^[0-9a-f]{64}$/;
const SUBJECT_SHA_RE = /^[0-9a-f]{7,64}$/;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function attestationCorePayload(a: Omit<GateAttestationV2, "attestation_sha" | "evidence">): Record<string, unknown> {
  return {
    schema: a.schema,
    subject_sha: a.subject_sha,
    check_id: a.check_id,
    pack: a.pack,
    verdict: a.verdict,
    evidence_sha: a.evidence_sha,
    actor: a.actor,
    ...(a.mandate_proof !== undefined ? { mandate_proof: a.mandate_proof } : {}),
    ...(a.policy_sha !== undefined ? { policy_sha: a.policy_sha } : {}),
    ...(a.rule_ids !== undefined && a.rule_ids.length > 0 ? { rule_ids: [...a.rule_ids].sort() } : {}),
    ...(a.waiver_reason !== undefined ? { waiver_reason: a.waiver_reason } : {}),
    ...(a.legacy_receipt !== undefined ? { legacy_receipt: a.legacy_receipt } : {}),
  };
}

/**
 * Emit one deterministic, content-addressed, secret-redacted `gate-attestation@2` record.
 * Every string leaf is redacted BEFORE computing `evidence_sha` and `attestation_sha`.
 */
export async function emitAttestation(input: EmitAttestationInput): Promise<GateAttestationV2> {
  if (!SUBJECT_SHA_RE.test(input.subject_sha)) {
    throw new GatesError("attestation_invalid", "subject_sha must be a 7..64 lowercase hex digest");
  }
  const redactedEvidence = redactDeep(input.evidence).value;
  const redactedActor = redact(input.actor).text.trim() || "unknown";
  const redactedWaiver = input.waiver_reason !== undefined ? redact(input.waiver_reason).text : undefined;
  const redactedMandate = input.mandate_proof !== undefined ? redactDeep(input.mandate_proof).value : undefined;
  const sortedRuleIds =
    input.rule_ids !== undefined && input.rule_ids.length > 0
      ? [...new Set(input.rule_ids)].sort()
      : undefined;

  const evidenceSha = await sha256Hex(canonicalJson(redactedEvidence));
  const core = attestationCorePayload({
    schema: GATE_ATTESTATION_SCHEMA,
    subject_sha: input.subject_sha,
    check_id: input.check_id,
    pack: input.pack,
    verdict: input.verdict,
    evidence_sha: evidenceSha,
    actor: redactedActor,
    ...(redactedMandate !== undefined ? { mandate_proof: redactedMandate } : {}),
    ...(input.policy_sha !== undefined ? { policy_sha: input.policy_sha } : {}),
    ...(sortedRuleIds !== undefined ? { rule_ids: sortedRuleIds } : {}),
    ...(redactedWaiver !== undefined ? { waiver_reason: redactedWaiver } : {}),
    ...(input.legacy_receipt !== undefined ? { legacy_receipt: input.legacy_receipt } : {}),
  });
  const attestationSha = await sha256Hex(canonicalJson(core));

  return {
    schema: GATE_ATTESTATION_SCHEMA,
    subject_sha: input.subject_sha,
    check_id: input.check_id,
    pack: input.pack,
    verdict: input.verdict,
    evidence_sha: evidenceSha,
    attestation_sha: attestationSha,
    actor: redactedActor,
    ...(redactedMandate !== undefined ? { mandate_proof: redactedMandate } : {}),
    evidence: redactedEvidence,
    ...(input.policy_sha !== undefined ? { policy_sha: input.policy_sha } : {}),
    ...(sortedRuleIds !== undefined ? { rule_ids: sortedRuleIds } : {}),
    ...(redactedWaiver !== undefined ? { waiver_reason: redactedWaiver } : {}),
    ...(input.legacy_receipt !== undefined ? { legacy_receipt: input.legacy_receipt } : {}),
  };
}

/** Assemble a deterministic, content-addressed bundle of attestations sorted by `check_id`. */
export async function buildAttestationBundle(input: {
  readonly subject_sha: string;
  readonly policy_sha?: string;
  readonly attestations: ReadonlyArray<GateAttestationV2>;
}): Promise<GateAttestationBundle> {
  const sorted = [...input.attestations].sort((a, b) => a.check_id.localeCompare(b.check_id));
  const verdict: "pass" | "fail" = sorted.some((a) => a.verdict === "fail") ? "fail" : "pass";
  const body = {
    schema: GATE_ATTESTATION_BUNDLE_SCHEMA,
    subject_sha: input.subject_sha,
    verdict,
    ...(input.policy_sha !== undefined ? { policy_sha: input.policy_sha } : {}),
    attestations: sorted,
  };
  const bundleSha = await sha256Hex(canonicalJson(body));
  return { ...body, bundle_sha: bundleSha };
}

export type VerifyAttestationResult =
  | { readonly ok: true; readonly attestation_sha: string; readonly evidence_sha: string }
  | { readonly ok: false; readonly code: "attestation_invalid" | "attestation_tampered"; readonly detail: string };

/** Validate shape and recompute `evidence_sha` and `attestation_sha` on an untrusted attestation. */
export async function verifyAttestationIntegrity(raw: unknown): Promise<VerifyAttestationResult> {
  if (!isRecord(raw) || raw.schema !== GATE_ATTESTATION_SCHEMA) {
    return { ok: false, code: "attestation_invalid", detail: `Expected schema "${GATE_ATTESTATION_SCHEMA}"` };
  }
  if (
    typeof raw.subject_sha !== "string" ||
    !SUBJECT_SHA_RE.test(raw.subject_sha) ||
    typeof raw.check_id !== "string" ||
    raw.check_id.length === 0 ||
    typeof raw.pack !== "string" ||
    raw.pack.length === 0 ||
    typeof raw.verdict !== "string" ||
    !(ATTESTATION_VERDICTS as readonly string[]).includes(raw.verdict) ||
    typeof raw.evidence_sha !== "string" ||
    !SHA256_RE.test(raw.evidence_sha) ||
    typeof raw.attestation_sha !== "string" ||
    !SHA256_RE.test(raw.attestation_sha) ||
    typeof raw.actor !== "string" ||
    !isRecord(raw.evidence)
  ) {
    return { ok: false, code: "attestation_invalid", detail: "Missing or malformed gate-attestation@2 fields" };
  }

  const computedEvidenceSha = await sha256Hex(canonicalJson(raw.evidence));
  if (computedEvidenceSha !== raw.evidence_sha) {
    return { ok: false, code: "attestation_tampered", detail: "evidence_sha does not match canonical evidence digest" };
  }

  const typed = raw as unknown as GateAttestationV2;
  const computedAttestationSha = await sha256Hex(canonicalJson(attestationCorePayload(typed)));
  if (computedAttestationSha !== raw.attestation_sha) {
    return { ok: false, code: "attestation_tampered", detail: "attestation_sha does not match canonical attestation digest" };
  }
  return { ok: true, attestation_sha: computedAttestationSha, evidence_sha: computedEvidenceSha };
}

/** Lossless conversion from legacy `gate-receipt@v2`/`v3` verdicts to `gate-attestation@2`. */
export function mapLegacyVerdict(verdict: "PASS" | "AMENDED" | "BLOCKING" | "SKIPPED"): AttestationVerdict {
  switch (verdict) {
    case "PASS":
    case "AMENDED":
      return "pass";
    case "BLOCKING":
      return "fail";
    case "SKIPPED":
      return "waived";
  }
}

/** Lossless bridge from `gate-attestation@2` back to legacy receipt verdict space. */
export function toLegacyVerdict(verdict: AttestationVerdict): "PASS" | "BLOCKING" | "SKIPPED" {
  switch (verdict) {
    case "pass":
      return "PASS";
    case "fail":
      return "BLOCKING";
    case "waived":
      return "SKIPPED";
  }
}

/** Convert a `gate-receipt@v2` or `gate-receipt@v3` record into a deterministic `gate-attestation@2`. */
export async function fromGateReceiptV3(raw: unknown): Promise<GateAttestationV2> {
  if (!isRecord(raw) || (raw.schema !== "gate-receipt@v2" && raw.schema !== "gate-receipt@v3")) {
    throw new GatesError("attestation_invalid", "Expected gate-receipt@v2 or gate-receipt@v3 input");
  }
  if (
    typeof raw.gate !== "string" ||
    typeof raw.verdict !== "string" ||
    !["PASS", "AMENDED", "BLOCKING", "SKIPPED"].includes(raw.verdict) ||
    typeof raw.actor !== "string" ||
    !isRecord(raw.artifact) ||
    typeof raw.artifact.sha256 !== "string"
  ) {
    throw new GatesError("attestation_invalid", "Malformed gate-receipt@v3 fields");
  }
  const commit = typeof raw.artifact.commit === "string" && SUBJECT_SHA_RE.test(raw.artifact.commit)
    ? raw.artifact.commit
    : raw.artifact.sha256;
  const mandate = isRecord(raw.mandate) && typeof raw.mandate.chain_digest === "string" && typeof raw.mandate.scope === "string"
    ? ({
        kind: "mandate-stamp@1",
        chain_digest: raw.mandate.chain_digest,
        scope: raw.mandate.scope,
      } satisfies MandateProofRef)
    : undefined;

  return emitAttestation({
    subject_sha: commit,
    check_id: `legacy-gate/${raw.gate}`,
    pack: "legacy-receipt@3",
    verdict: mapLegacyVerdict(raw.verdict as "PASS" | "AMENDED" | "BLOCKING" | "SKIPPED"),
    actor: raw.actor,
    ...(mandate !== undefined ? { mandate_proof: mandate } : {}),
    ...(typeof raw.reason === "string" ? { waiver_reason: raw.reason } : {}),
    legacy_receipt: {
      ...(typeof raw.issue === "string" ? { issue: raw.issue } : {}),
      ...(typeof raw.user_impact === "string" && ["U0", "U1", "U2", "U3"].includes(raw.user_impact)
        ? { user_impact: raw.user_impact as "U0" | "U1" | "U2" | "U3" }
        : {}),
      ...(Array.isArray(raw.rubrics) && raw.rubrics.every((r) => typeof r === "string")
        ? { rubrics: raw.rubrics }
        : {}),
    },
    evidence: {
      kind: "inline",
      summary: `Converted from ${raw.schema} (${raw.gate}: ${raw.verdict})`,
      details: { artifact_sha256: raw.artifact.sha256, evidence_count: Array.isArray(raw.evidence) ? raw.evidence.length : 0 },
    },
  });
}
