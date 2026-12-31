/**
 * Prototype of the signed-skip loop: run a check and sign the result, then decide elsewhere
 * whether that result still stands. It lives in `tests/` because the policy opt-in that must
 * guard a real skip does not exist yet, so no shipped command may offer one.
 */

import {
  ATTESTATION_JWS_TYP,
  claimsMatchAttestation,
  emitAttestationV3,
  formatUtcSeconds,
  type GateAttestationV3,
  parseAttestationV3,
} from "../../src/core/attestation-v3";
import { parseCompactJws, verifyCompactEs256Jws } from "../../src/core/mandate-crypto";
import { runShellCheck } from "../../src/runner/shell-check";
import type { CheckExecutionResult } from "../../src/runner/types";
import type { FakeAttestationSigner, TrustedKey } from "./fakes";
import { addressCheck, type CheckAddress, type CheckTarget, unsealedReason } from "./git-inputs";

const DAY = 86_400;

export type RunReason =
  | "dirty_tree"
  | "not_attested"
  | "signature_invalid"
  | "expired"
  | "inputs_sha_mismatch"
  | "env_digest_mismatch"
  | "verdict_not_pass";

export type Decision =
  | { readonly action: "skip"; readonly attested_from: string; readonly runner_class: string }
  | { readonly action: "run"; readonly reason: RunReason };

function execute(cwd: string, target: CheckTarget, subjectSha: string): CheckExecutionResult {
  return runShellCheck(
    { id: target.check_id, kind: "shell", command: target.command, env_allowlist: target.env_allowlist },
    { cwd, subjectSha, actor: "attested-ci", changedFiles: [], env: process.env },
  );
}

export type SignResult =
  | { readonly ok: true; readonly attestation: GateAttestationV3 }
  | { readonly ok: false; readonly reason: string };

/** Run a check and sign its result. The tree must equal `HEAD` before and after the run. */
export async function evalSign(cwd: string, target: CheckTarget, signer: FakeAttestationSigner, now: number): Promise<SignResult> {
  const before = unsealedReason(cwd);
  if (before !== null) return { ok: false, reason: before };
  const address = await addressCheck(cwd, target);
  const result = execute(cwd, target, address.subject_sha);
  const after = unsealedReason(cwd);
  if (after !== null) return { ok: false, reason: `after the check ran, ${after}` };
  if ((await addressCheck(cwd, target)).subject_sha !== address.subject_sha) return { ok: false, reason: "HEAD moved while the check ran" };
  const { files: _files, ...digests } = address;
  const record = await emitAttestationV3({
    ...digests,
    check_id: target.check_id,
    pack: target.pack,
    verdict: result.verdict,
    actor: "attested-ci",
    evidence: result.evidence,
    signed_at: formatUtcSeconds(now),
    expires_at: formatUtcSeconds(now + DAY),
  });
  return { ok: true, attestation: await signer.sign(record) };
}

async function judge(
  raw: unknown,
  address: CheckAddress,
  trust: ReadonlyArray<TrustedKey>,
  now: number,
): Promise<Decision> {
  const refuse = (reason: RunReason): Decision => ({ action: "run", reason });
  const parsed = await parseAttestationV3(raw);
  if (!parsed.ok) return refuse("signature_invalid");
  const record = parsed.attestation;
  const kid = parseCompactJws(record.signature.jws)?.header.kid;
  const key = trust.find((k) => k.kid === kid);
  if (key === undefined) return refuse("signature_invalid");
  const jws = await verifyCompactEs256Jws(record.signature.jws, key.jwk, ATTESTATION_JWS_TYP);
  if (!jws.ok || !claimsMatchAttestation(jws.payload, record)) return refuse("signature_invalid");
  if (jws.payload.iss !== key.iss || jws.payload.runner_class !== key.runner_class) return refuse("signature_invalid");
  const { iat, exp } = jws.payload as { iat: number; exp: number };
  if (exp <= now || iat > now + 60) return refuse("expired");
  if (record.inputs_sha !== address.inputs_sha) return refuse("inputs_sha_mismatch");
  if (record.env_digest !== address.env_digest) return refuse("env_digest_mismatch");
  if (record.verdict !== "pass") return refuse("verdict_not_pass");
  return { action: "skip", attested_from: record.subject_sha, runner_class: key.runner_class };
}

/** Decide whether any supplied record lets this check skip. Every doubt means run it. */
export async function decide(
  cwd: string,
  target: CheckTarget,
  attestations: ReadonlyArray<unknown>,
  trust: ReadonlyArray<TrustedKey>,
  now: number,
): Promise<Decision> {
  if (unsealedReason(cwd) !== null) return { action: "run", reason: "dirty_tree" };
  const address = await addressCheck(cwd, target);
  let decision: Decision = { action: "run", reason: "not_attested" };
  for (const raw of attestations) {
    const { check_id, pack } = (raw ?? {}) as Partial<GateAttestationV3>;
    if (check_id !== target.check_id || pack !== target.pack) continue;
    decision = await judge(raw, address, trust, now);
    if (decision.action === "skip") return decision;
  }
  return decision;
}

/** Skip the check when a record allows it, otherwise run it. */
export async function evalSkipAttested(
  cwd: string,
  target: CheckTarget,
  attestations: ReadonlyArray<unknown>,
  trust: ReadonlyArray<TrustedKey>,
  now: number,
): Promise<Decision & { readonly verdict: string }> {
  const decision = await decide(cwd, target, attestations, trust, now);
  return { ...decision, verdict: decision.action === "skip" ? "pass" : execute(cwd, target, "").verdict };
}
