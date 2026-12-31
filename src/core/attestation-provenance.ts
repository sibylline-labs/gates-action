/**
 * Decides which runner class a signer has earned, from its credential and the verifier's pins.
 * The record's own `runner_class` claim grants nothing: it only has to agree.
 */

import type { MandateProofRef } from "./attestation";
import { jwkThumbprintUri, OIDC_CREDENTIAL_KIND, type AttestationCredential } from "./attestation-credential";
import type { GateAttestationV3, RunnerClass } from "./attestation-v3";
import { normalizeP256PublicJwk, parseCompactJws, type P256PublicJwk } from "./mandate-crypto";
import { parseMandateScope } from "./mandate-scope";
import { MANDATE_OFFLINE_PROOF_VERSION, verifyMandateOfflineProof } from "./mandate-verify";
import { CLOCK_SKEW_SECONDS, verifyOidcToken } from "./oidc-verify";

/** A workflow allowed to earn Tier-B, named exactly. */
export interface PinnedWorkflow {
  /** The repository whose run asked for the token, `owner/name`. */
  readonly repository: string;
  /** `owner/name/.github/workflows/file.yml@refs/heads/<protected branch>`; no pattern is accepted. */
  readonly job_workflow_ref: string;
}

/** Everything a verifier trusts. A part left out trusts nobody. */
export interface AttestationTrust {
  /** The organisation a record may name. Required for Tier-A, because one issuer signs for many. */
  readonly org_id?: string;
  readonly issuer?: {
    readonly iss: string;
    readonly jwks: unknown;
    /** Where the key set is published. Read only by a run that consults the hosted cache. */
    readonly jwks_url?: string;
  };
  readonly oidc?: { readonly iss: string; readonly jwks: unknown; readonly workflows: ReadonlyArray<PinnedWorkflow> };
  readonly mandate?: {
    /** The repository a `ci:attest` scope must cover, `owner/name`. */
    readonly repository: string;
    readonly enrolledRootKeys: ReadonlyArray<unknown>;
    /** Root keys whose Mandates may also grant Tier-B. */
    readonly adminRootKeys?: ReadonlyArray<unknown>;
    readonly expectedRpId?: string;
    readonly expectedOrigin?: string;
  };
}

export type ProvenanceRefusal = "signature_invalid" | "signer_untrusted" | "expired";
export type Provenance =
  | {
      readonly ok: true;
      readonly key: P256PublicJwk;
      readonly iss: string;
      readonly runner_class: RunnerClass;
      readonly mandate_proof?: MandateProofRef;
    }
  | { readonly ok: false; readonly code: ProvenanceRefusal; readonly detail: string };

/** An offline Mandate cannot be revoked, so its whole chain must be short-lived. */
export const OFFLINE_MANDATE_MAX_SECONDS = 8 * 3600;
const PINNED_WORKFLOW_RE = /^([\w.-]+\/[\w.-]+)\/\.github\/workflows\/[\w.-]+\.ya?ml@(refs\/(?:heads|tags)\/[^\s*?]+)$/;
/** Events that run the ref's own code. The others can bring in a pull request's code or artifacts. */
const TRUSTED_EVENTS: ReadonlySet<unknown> = new Set(["push", "schedule", "workflow_dispatch"]);

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const refuse = (code: ProvenanceRefusal, detail: string): Provenance => ({ ok: false, code, detail });

function fromIssuer(record: GateAttestationV3, trust: AttestationTrust): Provenance {
  if (trust.issuer === undefined || trust.org_id === undefined) return refuse("signer_untrusted", "No issuer key set and organisation are pinned");
  const kid = parseCompactJws(record.signature.jws)?.header.kid;
  const keys = isRecord(trust.issuer.jwks) && Array.isArray(trust.issuer.jwks.keys) ? trust.issuer.jwks.keys : [];
  const key = kid === undefined ? null : normalizeP256PublicJwk(keys.find((k) => isRecord(k) && k.kid === kid));
  if (key === null) return refuse("signer_untrusted", "The signing key is not in the pinned issuer key set");
  return { ok: true, key, iss: trust.issuer.iss, runner_class: "tier-a:hermetic-sandbox" };
}

/** Why a verified token does not come from a pinned workflow on a protected ref, or `null`. */
function workflowProblem(claims: Readonly<Record<string, unknown>>, workflows: ReadonlyArray<PinnedWorkflow>, subjectSha: string): string | null {
  const pin = workflows.find((w) => w.repository === claims.repository && w.job_workflow_ref === claims.job_workflow_ref);
  const [, workflowRepo, workflowRef] = PINNED_WORKFLOW_RE.exec(pin?.job_workflow_ref ?? "") ?? [];
  if (pin === undefined || workflowRepo === undefined) return "The workflow is not pinned at a branch or tag";
  if (claims.ref_protected !== "true") return "The run's ref is not protected";
  // `ref_protected` describes the run's ref, so it vouches for the workflow's ref only when they are the same.
  if (workflowRepo === pin.repository && claims.ref !== workflowRef) return "The run's ref is not the pinned workflow's ref";
  if (!TRUSTED_EVENTS.has(claims.event_name)) return "The run's event can bring in unreviewed code";
  if (claims.sha !== subjectSha) return "The run was for another commit";
  return null;
}

async function fromOidc(
  record: GateAttestationV3,
  credential: Extract<AttestationCredential, { kind: typeof OIDC_CREDENTIAL_KIND }>,
  trust: AttestationTrust,
  signedAt: number,
): Promise<Provenance> {
  if (trust.oidc === undefined) return refuse("signer_untrusted", "No OIDC issuer is pinned");
  const { iss, jwks, workflows } = trust.oidc;
  const token = await verifyOidcToken(credential.token, { jwks, iss, audience: await jwkThumbprintUri(credential.jwk), at: signedAt });
  if (!token.ok) return token;
  const problem = workflowProblem(token.claims, workflows, record.subject_sha);
  if (problem !== null) return refuse("signer_untrusted", problem);
  return { ok: true, key: credential.jwk, iss, runner_class: "tier-b:oidc-runner" };
}

/** `claimed` only picks which grant to look for; the root key and the chain's scope decide. */
async function fromMandate(record: GateAttestationV3, proof: unknown, trust: AttestationTrust, signedAt: number, claimed: unknown): Promise<Provenance> {
  const pins = trust.mandate;
  if (pins === undefined) return refuse("signer_untrusted", "No Mandate root keys are pinned");
  const [tier, runnerClass, enrolledRootKeys] =
    claimed === "tier-b:oidc-runner"
      ? (["tier-b", claimed, pins.adminRootKeys ?? []] as const)
      : (["tier-c", "tier-c:local-delegated", pins.enrolledRootKeys] as const);
  const res = await verifyMandateOfflineProof(proof, {
    now: signedAt,
    enrolledRootKeys,
    ...(pins.expectedRpId !== undefined ? { expectedRpId: pins.expectedRpId } : {}),
    ...(pins.expectedOrigin !== undefined ? { expectedOrigin: pins.expectedOrigin } : {}),
  });
  if (!res.ok) {
    const code = res.code === "expired" ? "expired" : res.code === "root_key_not_enrolled" ? "signer_untrusted" : "signature_invalid";
    return refuse(code, `Mandate refused (${res.code}): ${res.detail}`);
  }
  if (signedAt < res.rootIat - CLOCK_SKEW_SECONDS) return refuse("expired", "The Mandate was issued after the record was signed");
  if (res.rootExp - res.rootIat > OFFLINE_MANDATE_MAX_SECONDS) {
    return refuse("signer_untrusted", `An offline Mandate may last at most ${OFFLINE_MANDATE_MAX_SECONDS} seconds`);
  }
  if (res.holderKey === null) return refuse("signer_untrusted", "The Mandate names no signing key");
  // Exact, not covering: a scope that leaves one out would grant every repository, pack or tier, and one
  // that adds a parameter sets a condition this verifier does not check.
  // A scope value cannot hold `@` in every Mandate grammar, so `name@major` is written `name:major`.
  const wanted = { repo: pins.repository, pack: record.pack.replace("@", ":"), tier };
  const scope = res.scopes.find((raw) => {
    const parsed = parseMandateScope(raw);
    return parsed?.verb === "ci:attest" && parsed.params.size === 3 && Object.entries(wanted).every(([k, v]) => parsed.params.get(k) === v);
  });
  if (scope === undefined) return refuse("signer_untrusted", `The Mandate grants no ci:attest ${tier} for this repository and pack`);
  return {
    ok: true,
    key: res.holderKey,
    iss: await jwkThumbprintUri(res.rootKey),
    runner_class: runnerClass,
    mandate_proof: { kind: MANDATE_OFFLINE_PROOF_VERSION, chain_digest: res.chainDigest, root_digest: res.rootDigest, scope, depth: res.depth },
  };
}

export async function deriveProvenance(record: GateAttestationV3, trust: AttestationTrust, signedAt: number, claimed: unknown): Promise<Provenance> {
  const { credential } = record.signature;
  if (credential === undefined) return fromIssuer(record, trust);
  return credential.kind === OIDC_CREDENTIAL_KIND
    ? fromOidc(record, credential, trust, signedAt)
    : fromMandate(record, credential.proof, trust, signedAt, claimed);
}
