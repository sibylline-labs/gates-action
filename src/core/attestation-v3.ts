/**
 * `gate-attestation@3`: a check result addressed by its inputs and environment, carrying a
 * signature. This module holds the wire contract: emit, strict parse, signed claims, bundle.
 *
 * Parsing proves a record is well formed and unaltered. It does not prove who signed it, so a
 * parsed record must never skip a check until its signature is verified against a trusted key.
 */

import {
  ATTESTATION_VERDICTS,
  type AttestationVerdict,
  type GateAttestationEvidence,
  type MandateProofRef,
} from "./attestation";
import { credentialProblem, type AttestationCredential } from "./attestation-credential";
import { compareCodeUnits } from "./attestation-inputs";
import { canonicalJson, sha256Hex } from "./canonical";
import { CHECK_ID_RE, PACK_REF_RE } from "./check-pack";
import { GatesError } from "./errors";
import { MAX_JWS_LENGTH } from "./mandate-crypto";
import { redact, redactDeep } from "./redact";

export const GATE_ATTESTATION_V3_SCHEMA = "gate-attestation@3" as const;
export const GATE_ATTESTATION_BUNDLE_V3_SCHEMA = "gate-attestation-bundle@3" as const;
export const ATTESTATION_JWS_TYP = "gate-attestation+jws" as const;
/** Longest canonical JSON a signed record may have. */
export const ATTESTATION_MAX_CHARS = 1_048_576;
export const RUNNER_CLASSES = ["tier-a:hermetic-sandbox", "tier-b:oidc-runner", "tier-c:local-delegated"] as const;
export type RunnerClass = (typeof RUNNER_CLASSES)[number];

export interface AttestationSignature {
  readonly alg: "ES256";
  /** Compact JWS with `typ: "gate-attestation+jws"` over {@link AttestationClaims}. */
  readonly jws: string;
  readonly mandate_proof?: MandateProofRef;
  /** Shows whose key signed. Absent when the verifier already pins the key. */
  readonly credential?: AttestationCredential;
}

/** A record before signing. It has no `signature`, so it is not a {@link GateAttestationV3}. */
export interface UnsignedGateAttestationV3 {
  readonly schema: typeof GATE_ATTESTATION_V3_SCHEMA;
  readonly subject_sha: string;
  readonly inputs_sha: string;
  readonly env_digest: string;
  readonly check_id: string;
  readonly pack: string;
  readonly verdict: AttestationVerdict;
  readonly evidence_sha: string;
  readonly attestation_sha: string;
  readonly signed_at: string;
  readonly expires_at: string;
  readonly actor: string;
  readonly evidence: GateAttestationEvidence;
  readonly policy_sha?: string;
}

export interface GateAttestationV3 extends UnsignedGateAttestationV3 {
  readonly signature: AttestationSignature;
}

export interface GateAttestationBundleV3 {
  readonly schema: typeof GATE_ATTESTATION_BUNDLE_V3_SCHEMA;
  readonly attestations: ReadonlyArray<GateAttestationV3>;
  readonly bundle_sha: string;
}

/** The JWS payload. Everything a verifier relies on is in here, not in the record around it. */
export interface AttestationClaims {
  readonly attestation_sha: string;
  readonly inputs_sha: string;
  readonly env_digest: string;
  readonly check_id: string;
  readonly verdict: AttestationVerdict;
  /** What the signer says it is. A verifier derives the tier from the key and refuses a mismatch. */
  readonly runner_class: RunnerClass;
  readonly iat: number;
  readonly exp: number;
  readonly iss: string;
  readonly org_id?: string;
  readonly mandate_chain_digest?: string;
  /** The Demeter run that produced a Tier-A record. */
  readonly demeter_run_id?: string;
}

const SHA256_RE = /^[0-9a-f]{64}$/;
const COMMIT_SHA_RE = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const UTC_SECONDS_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const NAME_MAX = 256;

const REQUIRED_KEYS = [
  "schema", "subject_sha", "inputs_sha", "env_digest", "check_id", "pack", "verdict", "evidence_sha",
  "attestation_sha", "signed_at", "expires_at", "actor", "evidence", "signature",
] as const;
const ALLOWED_KEYS: ReadonlySet<string> = new Set([...REQUIRED_KEYS, "policy_sha"]);
const SIGNATURE_KEYS: ReadonlySet<string> = new Set(["alg", "jws", "mandate_proof", "credential"]);

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const matches = (v: unknown, re: RegExp): boolean => typeof v === "string" && re.test(v);
const isShortText = (v: unknown): boolean => typeof v === "string" && v.length > 0 && v.length <= NAME_MAX;

/** Epoch seconds of a `YYYY-MM-DDTHH:MM:SSZ` time, or `null` when it is not a real one. */
export function parseUtcSeconds(value: unknown): number | null {
  if (typeof value !== "string" || !UTC_SECONDS_RE.test(value)) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) && formatUtcSeconds(ms / 1000) === value ? ms / 1000 : null;
}

export function formatUtcSeconds(epochSeconds: number): string {
  return new Date(epochSeconds * 1000).toISOString().replace(".000Z", "Z");
}

/** The hashed fields. Times are left out, so equal results share a digest; the JWS binds them. */
function corePayload(a: Omit<UnsignedGateAttestationV3, "attestation_sha">): Record<string, unknown> {
  return {
    schema: a.schema,
    subject_sha: a.subject_sha,
    inputs_sha: a.inputs_sha,
    env_digest: a.env_digest,
    check_id: a.check_id,
    pack: a.pack,
    verdict: a.verdict,
    evidence_sha: a.evidence_sha,
    actor: a.actor,
    ...(a.policy_sha !== undefined ? { policy_sha: a.policy_sha } : {}),
  };
}

function shapeProblem(a: Record<string, unknown>): string | null {
  if (a.schema !== GATE_ATTESTATION_V3_SCHEMA) return `schema must be "${GATE_ATTESTATION_V3_SCHEMA}"`;
  if (!matches(a.subject_sha, COMMIT_SHA_RE)) return "subject_sha must be a full commit id";
  for (const key of ["inputs_sha", "env_digest", "evidence_sha", "attestation_sha"] as const) {
    if (!matches(a[key], SHA256_RE)) return `${key} must be a SHA-256 hex digest`;
  }
  if (a.policy_sha !== undefined && !matches(a.policy_sha, SHA256_RE)) return "policy_sha must be a SHA-256 hex digest";
  if (!isShortText(a.check_id) || !matches(a.check_id, CHECK_ID_RE)) return "check_id is malformed";
  if (!isShortText(a.pack) || !matches(a.pack, PACK_REF_RE)) return "pack is malformed";
  if (!(ATTESTATION_VERDICTS as ReadonlyArray<unknown>).includes(a.verdict)) return "verdict is unknown";
  if (!isShortText(a.actor)) return `actor must be 1 to ${NAME_MAX} characters`;
  const signedAt = parseUtcSeconds(a.signed_at);
  const expiresAt = parseUtcSeconds(a.expires_at);
  if (signedAt === null || expiresAt === null) return "signed_at and expires_at must be UTC times to the second";
  if (expiresAt <= signedAt) return "expires_at must be after signed_at";
  if (!isRecord(a.evidence) || typeof a.evidence.kind !== "string" || typeof a.evidence.summary !== "string") {
    return "evidence needs a kind and a summary";
  }
  return null;
}

export interface EmitAttestationV3Input {
  readonly subject_sha: string;
  readonly inputs_sha: string;
  readonly env_digest: string;
  readonly check_id: string;
  readonly pack: string;
  readonly verdict: AttestationVerdict;
  readonly actor: string;
  readonly evidence: GateAttestationEvidence;
  readonly signed_at: string;
  readonly expires_at: string;
  readonly policy_sha?: string;
}

/** Build an unsigned record. Secrets are redacted before anything is hashed. */
export async function emitAttestationV3(input: EmitAttestationV3Input): Promise<UnsignedGateAttestationV3> {
  const evidence = redactDeep(input.evidence).value;
  const body = {
    schema: GATE_ATTESTATION_V3_SCHEMA,
    subject_sha: input.subject_sha,
    inputs_sha: input.inputs_sha,
    env_digest: input.env_digest,
    check_id: input.check_id,
    pack: input.pack,
    verdict: input.verdict,
    evidence_sha: await sha256Hex(canonicalJson(evidence)),
    signed_at: input.signed_at,
    expires_at: input.expires_at,
    actor: redact(input.actor).text.trim() || "unknown",
    evidence,
    ...(input.policy_sha !== undefined ? { policy_sha: input.policy_sha } : {}),
  };
  const record = { ...body, attestation_sha: await sha256Hex(canonicalJson(corePayload(body))) };
  const problem = shapeProblem(record);
  if (problem !== null) throw new GatesError("attestation_invalid", problem);
  return record;
}

/** The claims a signer signs for a record. */
export function attestationClaims(
  record: UnsignedGateAttestationV3,
  signer: Pick<AttestationClaims, "iss" | "runner_class" | "org_id" | "mandate_chain_digest" | "demeter_run_id">,
): AttestationClaims {
  const iat = parseUtcSeconds(record.signed_at);
  const exp = parseUtcSeconds(record.expires_at);
  if (iat === null || exp === null) {
    throw new GatesError("attestation_invalid", "signed_at and expires_at must be UTC times to the second");
  }
  return {
    attestation_sha: record.attestation_sha,
    inputs_sha: record.inputs_sha,
    env_digest: record.env_digest,
    check_id: record.check_id,
    verdict: record.verdict,
    runner_class: signer.runner_class,
    iat,
    exp,
    iss: signer.iss,
    ...(signer.org_id !== undefined ? { org_id: signer.org_id } : {}),
    ...(signer.mandate_chain_digest !== undefined ? { mandate_chain_digest: signer.mandate_chain_digest } : {}),
    ...(signer.demeter_run_id !== undefined ? { demeter_run_id: signer.demeter_run_id } : {}),
  };
}

/** Whether a verified JWS payload is about this record: every shared field must be equal. */
export function claimsMatchAttestation(payload: Readonly<Record<string, unknown>>, record: GateAttestationV3): boolean {
  return (
    payload.attestation_sha === record.attestation_sha &&
    payload.inputs_sha === record.inputs_sha &&
    payload.env_digest === record.env_digest &&
    payload.check_id === record.check_id &&
    payload.verdict === record.verdict &&
    payload.iat === parseUtcSeconds(record.signed_at) &&
    payload.exp === parseUtcSeconds(record.expires_at) &&
    payload.mandate_chain_digest === record.signature.mandate_proof?.chain_digest
  );
}

export type ParseAttestationV3Result =
  | { readonly ok: true; readonly attestation: GateAttestationV3 }
  | { readonly ok: false; readonly code: "attestation_invalid" | "attestation_tampered"; readonly detail: string };

/** Parse an untrusted record: exact keys, bounded fields, both digests recomputed. */
export async function parseAttestationV3(raw: unknown): Promise<ParseAttestationV3Result> {
  const invalid = (detail: string): ParseAttestationV3Result => ({ ok: false, code: "attestation_invalid", detail });
  if (!isRecord(raw)) return invalid("Expected an object");
  // The name is the sender's text, so it is not repeated.
  if (Object.keys(raw).some((key) => !ALLOWED_KEYS.has(key))) return invalid("The record has an unknown field");
  const problem = shapeProblem(raw);
  if (problem !== null) return invalid(problem);
  const sig = raw.signature;
  if (!isRecord(sig) || Object.keys(sig).some((key) => !SIGNATURE_KEYS.has(key))) return invalid("signature is malformed");
  if (sig.alg !== "ES256" || typeof sig.jws !== "string" || sig.jws.length === 0 || sig.jws.length > MAX_JWS_LENGTH) {
    return invalid(`signature must be an ES256 JWS of at most ${MAX_JWS_LENGTH} characters`);
  }
  if (sig.mandate_proof !== undefined && (!isRecord(sig.mandate_proof) || typeof sig.mandate_proof.chain_digest !== "string")) {
    return invalid("signature.mandate_proof needs a chain_digest");
  }
  const badCredential = sig.credential === undefined ? null : credentialProblem(sig.credential);
  if (badCredential !== null) return invalid(badCredential);
  const attestation = raw as unknown as GateAttestationV3;
  if ((await sha256Hex(canonicalJson(attestation.evidence))) !== attestation.evidence_sha) {
    return { ok: false, code: "attestation_tampered", detail: "evidence_sha does not match the evidence" };
  }
  if ((await sha256Hex(canonicalJson(corePayload(attestation)))) !== attestation.attestation_sha) {
    return { ok: false, code: "attestation_tampered", detail: "attestation_sha does not match the record" };
  }
  return { ok: true, attestation };
}

/** Collect signed records, which may come from different commits, in a stable order. */
export async function buildAttestationBundleV3(
  attestations: ReadonlyArray<GateAttestationV3>,
): Promise<GateAttestationBundleV3> {
  const sorted = [...attestations].sort(
    (a, b) => compareCodeUnits(a.check_id, b.check_id) || compareCodeUnits(a.attestation_sha, b.attestation_sha),
  );
  const body = { schema: GATE_ATTESTATION_BUNDLE_V3_SCHEMA, attestations: sorted };
  return { ...body, bundle_sha: await sha256Hex(canonicalJson(body)) };
}
