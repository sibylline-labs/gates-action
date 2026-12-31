/**
 * The only way a signed record becomes trusted, and the only way a trusted record skips a check.
 *
 * Both results are branded and minted here. TypeScript lets `any` and casts through a brand, so
 * `rules/gates-skip-requires-verified-brand.yml` refuses those elsewhere, and each object is also
 * registered at run time: a copy or a hand-made one is not a member.
 */

import type { MandateProofRef } from "./attestation";
import { deriveProvenance, type AttestationTrust, type ProvenanceRefusal } from "./attestation-provenance";
import { ATTESTATION_JWS_TYP, ATTESTATION_MAX_CHARS, claimsMatchAttestation, parseAttestationV3, parseUtcSeconds, RUNNER_CLASSES, type GateAttestationV3, type RunnerClass } from "./attestation-v3";
import { canonicalJson } from "./canonical";
import type { GatesErrorCode } from "./errors";
import { parseCompactJws, verifyCompactEs256Jws } from "./mandate-crypto";
import { CLOCK_SKEW_SECONDS } from "./oidc-verify";

const DAY = 86_400;
/** How old a record may be, whatever its own `expires_at` says. */
export const ATTESTATION_MAX_AGE_SECONDS: Readonly<Record<RunnerClass, number>> = {
  "tier-a:hermetic-sandbox": 7 * DAY,
  "tier-b:oidc-runner": 7 * DAY,
  "tier-c:local-delegated": DAY,
};

declare const verifiedBrand: unique symbol;
declare const skipBrand: unique symbol;

export interface VerifiedSignedAttestation {
  readonly [verifiedBrand]: true;
  readonly attestation: GateAttestationV3;
  /** Earned by the signer's credential, never read from the record. */
  readonly verified_tier: RunnerClass;
  readonly iss: string;
  readonly mandate_proof?: MandateProofRef;
}

/** Anything that is not verified is Tier-D, which can never skip. */
export type VerifySignedAttestationResult =
  | { readonly ok: true; readonly verified: VerifiedSignedAttestation }
  | {
      readonly ok: false;
      readonly tier: "tier-d";
      readonly code: Extract<GatesErrorCode, "attestation_invalid" | "attestation_tampered" | ProvenanceRefusal>;
      readonly detail: string;
    };

export type MinimumTier = "tier-a" | "tier-b" | "tier-c";
export interface AttestationTarget {
  readonly check_id: string;
  readonly pack: string;
  readonly inputs_sha: string;
  readonly env_digest: string;
  readonly min_tier: MinimumTier;
  /** A limit shorter than the tier's own, counted from `signed_at` to `now` (epoch seconds). */
  readonly max_age?: { readonly seconds: number; readonly now: number };
}

export interface AttestedSkip {
  readonly [skipBrand]: true;
  readonly action: "skip";
  readonly attested_from: string;
  readonly attestation_sha: string;
  readonly verified_tier: RunnerClass;
}
export interface AttestedRun {
  readonly action: "run";
  readonly reason: Extract<
    GatesErrorCode,
    "signature_invalid" | "check_mismatch" | "inputs_sha_mismatch" | "env_digest_mismatch" | "tier_too_low" | "verdict_not_pass" | "expired"
  >;
}

const CLAIM_KEYS: ReadonlySet<string> = new Set([
  "attestation_sha", "inputs_sha", "env_digest", "check_id", "verdict", "runner_class", "iat", "exp", "iss", "org_id",
  "mandate_chain_digest", "demeter_run_id",
]);
const verifiedRecords = new WeakSet<object>();
const skips = new WeakSet<object>();

function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

function mint<T extends object>(registry: WeakSet<object>, value: T): T {
  deepFreeze(value);
  registry.add(value);
  return value;
}

async function verify(raw: unknown, trust: AttestationTrust, now: number): Promise<VerifySignedAttestationResult> {
  const refuse = (code: Exclude<VerifySignedAttestationResult, { ok: true }>["code"], detail: string): VerifySignedAttestationResult => ({
    ok: false,
    tier: "tier-d",
    code,
    detail,
  });
  // The checks below wait on WebCrypto. A private copy keeps the caller from changing the record between them.
  const record: unknown = structuredClone(raw);
  if (canonicalJson(record).length > ATTESTATION_MAX_CHARS) return refuse("attestation_invalid", `The record exceeds ${ATTESTATION_MAX_CHARS} characters`);
  const parsed = await parseAttestationV3(record);
  if (!parsed.ok) return refuse(parsed.code, parsed.detail);
  const { attestation } = parsed;
  const claims = parseCompactJws(attestation.signature.jws)?.payload;
  if (claims === undefined) return refuse("signature_invalid", "The signature is not a compact JWS");
  if (Object.keys(claims).some((key) => !CLAIM_KEYS.has(key))) return refuse("signature_invalid", "The signature carries an unknown claim");
  if (!claimsMatchAttestation(claims, attestation)) return refuse("signature_invalid", "The signed claims are not about this record");
  const { iat, exp } = claims as { iat: number; exp: number };

  const signer = await deriveProvenance(attestation, trust, iat, claims.runner_class);
  if (!signer.ok) return refuse(signer.code, signer.detail);
  const jws = await verifyCompactEs256Jws(attestation.signature.jws, signer.key, ATTESTATION_JWS_TYP);
  if (!jws.ok) return refuse("signature_invalid", jws.detail);

  if (claims.runner_class !== signer.runner_class) return refuse("signer_untrusted", "The signer has not earned the runner class it claims");
  if (claims.iss !== signer.iss) return refuse("signer_untrusted", "The record names another issuer");
  if (claims.mandate_chain_digest !== signer.mandate_proof?.chain_digest) return refuse("signature_invalid", "The record names another Mandate chain");
  const tierA = signer.runner_class === "tier-a:hermetic-sandbox";
  if ((tierA || claims.org_id !== undefined) && (claims.org_id === undefined || claims.org_id !== trust.org_id)) {
    return refuse("signer_untrusted", "The record names another organisation");
  }
  if (tierA && (typeof claims.demeter_run_id !== "string" || claims.demeter_run_id.length === 0)) {
    return refuse("signer_untrusted", "A Tier-A record must name the Demeter run that produced it");
  }
  if (iat > now + CLOCK_SKEW_SECONDS || exp <= now) return refuse("expired", "The record is not valid at this time");
  if (now - iat >= ATTESTATION_MAX_AGE_SECONDS[signer.runner_class]) return refuse("expired", "The record is older than its tier allows");

  const { mandate_proof: _unsigned, ...signature } = attestation.signature;
  const { mandate_proof } = signer;
  const verified = {
    // The record's copy of these details is outside the signature, so the verified ones replace it.
    attestation: { ...attestation, signature: mandate_proof === undefined ? signature : { ...signature, mandate_proof } },
    verified_tier: signer.runner_class,
    iss: signer.iss,
    ...(mandate_proof !== undefined ? { mandate_proof } : {}),
  };
  return { ok: true, verified: mint(verifiedRecords, verified as VerifiedSignedAttestation) };
}

/** Verify an untrusted record against pinned keys. Every doubt is a refusal, never an exception. */
export async function verifySignedAttestation(
  raw: unknown,
  trust: AttestationTrust,
  options: { readonly now?: number } = {},
): Promise<VerifySignedAttestationResult> {
  const now = options.now ?? Math.floor(Date.now() / 1000);
  try {
    if (!Number.isFinite(now)) throw new RangeError("now");
    return await verify(raw, trust, now);
  } catch {
    // Values that cannot be cloned or serialised, or that nest too deeply.
    return { ok: false, tier: "tier-d", code: "attestation_invalid", detail: "The record or the trust settings could not be read" };
  }
}

/** Whether a verified record stands in for running `target` now. */
export function attestedSkip(verified: VerifiedSignedAttestation, target: AttestationTarget): AttestedSkip | AttestedRun {
  const run = (reason: AttestedRun["reason"]): AttestedRun => ({ action: "run", reason });
  if (!verifiedRecords.has(verified)) return run("signature_invalid");
  const { attestation, verified_tier } = verified;
  if (attestation.check_id !== target.check_id || attestation.pack !== target.pack) return run("check_mismatch");
  if (attestation.inputs_sha !== target.inputs_sha) return run("inputs_sha_mismatch");
  if (attestation.env_digest !== target.env_digest) return run("env_digest_mismatch");
  // An unknown floor gives -1, which no tier meets.
  const floor = RUNNER_CLASSES.findIndex((name) => name.startsWith(`${target.min_tier}:`));
  if (RUNNER_CLASSES.indexOf(verified_tier) > floor) return run("tier_too_low");
  if (attestation.verdict !== "pass") return run("verdict_not_pass");
  const age = target.max_age;
  // Written so that a time that cannot be read, or a NaN limit, runs the check.
  if (age !== undefined && !(age.now - (parseUtcSeconds(attestation.signed_at) ?? -Infinity) < age.seconds)) return run("expired");
  const skip = { action: "skip" as const, attested_from: attestation.subject_sha, attestation_sha: attestation.attestation_sha, verified_tier };
  return mint(skips, skip as AttestedSkip);
}

/** Whether a decision is a skip made by `attestedSkip`. Code that acts on a skip must ask this, not read `action`. */
export function isAttestedSkip(decision: unknown): decision is AttestedSkip {
  return typeof decision === "object" && decision !== null && skips.has(decision);
}
