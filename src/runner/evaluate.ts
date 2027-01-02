/**
 * Deterministic `evaluateGates()` orchestrator:
 *  - loads gates-policy@2 (gates.yaml, from the base ref when one is given) and/or explicit check-pack@1 references
 *  - resolves git context (subject_sha, branch, changedFiles, actor)
 *  - evaluates matched rules in deterministic check_id order
 *  - executes built-in and declarative checks (`shell`, `ast-grep`, `http-probe`, `mandate-verify`)
 *  - optionally applies a Mandate waiver on failure, verified against the base ref's keys
 *  - emits content-addressed, secret-redacted `gate-attestation@2` bundle
 */

import {
  buildAttestationBundle,
  emitAttestation,
  type GateAttestationBundle,
  type GateAttestationV2,
  type MandateProofRef,
} from "../core/attestation";
import type { AttestationSigner } from "../core/attestation-sign";
import type { GateAttestationV3 } from "../core/attestation-v3";
import { isAttestedSkip } from "../core/attestation-verify";
import type { CheckDefinition } from "../core/check-pack";
import type { AuditMismatchReport } from "../core/attestation-hosted";
import { GatesError } from "../core/errors";
import { runBuiltinCheck } from "../packs/index";
import { runAstGrepCheck } from "./ast-grep-check";
import { attestCheck } from "./attest-check";
import { addressedRun } from "./check-address";
import { assertHostedUrl, reportAuditMismatches, uploadAttestations, type HostedOptions } from "./hosted-io";
import { runHttpProbeCheck } from "./http-probe-check";
import { runMandateVerifyCheck } from "./mandate-check";
import { MONOTONE_PACK, runMonotoneCheck } from "./monotone-check";
import { describeMiss, describeSkip, preflightChecks } from "./preflight";
import { runReceiptVerifyCheck } from "./receipt-check";
import { resolvePlan, type EvaluateGatesOptions } from "./resolve-plan";
import { runShellCheck } from "./shell-check";
import type { CheckExecutionResult, CheckRunContext, ReceiptCacheEntry } from "./types";
import { readWaiverProof, verifyWaiverProof } from "./waiver-proof";

export type { EvaluateGatesOptions } from "./resolve-plan";

/** The Mandate that waives this one check on this pull request, if the proof is one. */
async function findMandateWaiver(checkId: string, waiverProofPath: string, ctx: CheckRunContext): Promise<MandateProofRef | undefined> {
  const doc = readWaiverProof(waiverProofPath, ctx);
  for (const act of [`mandate:gate:skip?gate=${checkId}`, `mandate:gate:waive_evidence?requirement=${checkId}`]) {
    const proof = await verifyWaiverProof(doc, { act, undelegated: true }, ctx);
    if (proof !== undefined) return proof;
  }
  return undefined;
}

async function executeCheckDefinition(
  def: CheckDefinition,
  configOverride: Readonly<Record<string, unknown>>,
  ctx: CheckRunContext,
): Promise<CheckExecutionResult> {
  switch (def.kind) {
    case "shell":
      return runShellCheck(def, ctx);
    case "ast-grep":
      return runAstGrepCheck(def, ctx);
    case "http-probe":
      return runHttpProbeCheck(def);
    case "mandate-verify":
      return runMandateVerifyCheck(def, ctx);
    case "receipt-verify":
      return runReceiptVerifyCheck(def, ctx);
    case "builtin":
      return runBuiltinCheck(def.handler, { ...(def.defaults ?? {}), ...configOverride }, ctx);
  }
}

export interface GatesRunOptions extends EvaluateGatesOptions {
  /** Signed records, as a file or a directory, that may stand in for running a check. */
  readonly skipAttested?: string;
  /** Sign each `shell` check that declares `inputs` as it runs. */
  readonly signer?: () => Promise<AttestationSigner>;
  /** The hosted cache: consulted before checks run, sent the records this run signs and told of audit mismatches. */
  readonly hosted?: HostedOptions;
}

export interface GatesRun {
  readonly bundle: GateAttestationBundle;
  readonly signed: ReadonlyArray<GateAttestationV3>;
  /** Checks an audit ran that did not pass although a signed record says they did. */
  readonly mismatches: ReadonlyArray<string>;
  readonly warnings: ReadonlyArray<string>;
}

export async function evaluateGates(options: EvaluateGatesOptions): Promise<GateAttestationBundle> {
  return (await runGates(options)).bundle;
}

export async function runGates(options: GatesRunOptions): Promise<GatesRun> {
  if (options.hosted !== undefined) assertHostedUrl(options.hosted);
  const resolved = await resolvePlan(options);
  const { cwd, env, judging, policy, policySha, checkDefs, gitCtx, deltas, plan } = resolved;
  // Every skip is decided before any check runs, so what one check writes cannot change another's.
  const preflight = options.skipAttested !== undefined || options.hosted !== undefined ? await preflightChecks(resolved, options) : undefined;
  const signed: Array<GateAttestationV3> = [];
  const mismatches: Array<string> = [];
  const reports: Array<AuditMismatchReport> = [];

  const runCtx: CheckRunContext = {
    cwd,
    subjectSha: gitCtx.subjectSha,
    actor: gitCtx.actor,
    changedFiles: gitCtx.changedFiles,
    ...(gitCtx.branch !== undefined ? { branch: gitCtx.branch } : {}),
    ...(options.onboardingUrl !== undefined ? { onboardingUrl: options.onboardingUrl } : {}),
    ...(options.mandateProofPath !== undefined ? { mandateProofPath: options.mandateProofPath } : {}),
    ...(options.issue !== undefined ? { issue: options.issue } : {}),
    ...(options.receiptsPath !== undefined ? { receiptsPath: options.receiptsPath } : {}),
    ...(options.receiptStoreUrl !== undefined ? { receiptStoreUrl: options.receiptStoreUrl } : {}),
    ...(policy?.receipts !== undefined ? { receiptDefaults: policy.receipts } : {}),
    receiptCache: new Map<string, ReceiptCacheEntry>(),
    ...(judging?.trustFiles !== undefined ? { trustFiles: judging.trustFiles } : {}),
    env,
  };

  const attestations: Array<GateAttestationV2> = [];
  for (const req of plan) {
    let result: CheckExecutionResult;
    if (req.pack === MONOTONE_PACK) {
      result = await runMonotoneCheck(deltas, options.waiverProofPath, runCtx);
    } else if (req.mandate !== undefined) {
      const { kind: _ignoredKind, scope, ...mandateFields } = req.mandate;
      result = await runMandateVerifyCheck({ id: req.check_id, kind: "mandate-verify", required_scope: scope, ...mandateFields }, runCtx);
    } else if (req.receipt !== undefined) {
      const { kind: _ignoredKind, ...receiptFields } = req.receipt;
      result = await runReceiptVerifyCheck({ id: req.check_id, kind: "receipt-verify", ...receiptFields }, runCtx);
    } else {
      const entry = checkDefs.get(req.check_id);
      if (entry === undefined) {
        throw new GatesError("unknown_check", `Check "${req.check_id}" is not registered in any loaded pack`);
      }
      const cfg = policy?.config[req.check_id] ?? {};
      const outcome = preflight?.outcomes.get(req.check_id);
      const addressed = entry.def.kind === "shell" && entry.def.inputs !== undefined ? entry.def : undefined;
      if (isAttestedSkip(outcome)) {
        result = { verdict: "pass", evidence: { kind: "attested-skip", summary: describeSkip(outcome) } };
      } else if (addressed !== undefined && options.signer !== undefined) {
        const record = await attestCheck({ cwd, pack: req.pack, check: addressed, actor: gitCtx.actor, signer: options.signer, env });
        signed.push(record);
        result = { verdict: record.verdict, evidence: record.evidence };
      } else if (addressed !== undefined && preflight !== undefined) {
        // The environment the record was made in, so an audit compares like with like.
        const run = addressedRun(addressed, env);
        result = runShellCheck(run.check, { ...runCtx, env: run.env });
      } else {
        result = await executeCheckDefinition(entry.def, cfg, entry.trustFiles !== undefined ? { ...runCtx, trustFiles: entry.trustFiles } : runCtx);
      }
      const missed = outcome !== undefined && !isAttestedSkip(outcome) ? outcome : undefined;
      if (missed !== undefined) {
        result = { ...result, evidence: { ...result.evidence, summary: `${describeMiss(missed)} — ${result.evidence.summary}` } };
      }
      if (missed?.prior !== undefined && result.verdict !== "pass") {
        mismatches.push(req.check_id);
        // A record with a prior was matched on this address, so the check has one.
        const address = preflight!.addresses.get(req.check_id)!;
        reports.push({
          schema: "gate-audit-mismatch@1",
          check_id: req.check_id,
          pack: req.pack,
          subject_sha: address.subject_sha,
          inputs_sha: address.inputs_sha,
          env_digest: address.env_digest,
          prior_attestation_sha: missed.prior.attestation_sha,
        });
        const detail = `attestation_audit_mismatch: record ${missed.prior.attestation_sha} says pass at ${missed.prior.subject_sha}`;
        result = { verdict: "fail", evidence: { ...result.evidence, summary: `${detail}\n${result.evidence.summary}` } };
      }
    }

    // The generic waiver scopes are delegable, so they never cover a policy widening.
    if (result.verdict === "fail" && req.pack !== MONOTONE_PACK && !mismatches.includes(req.check_id) && options.waiverProofPath !== undefined) {
      const waiver = await findMandateWaiver(req.check_id, options.waiverProofPath, runCtx);
      if (waiver !== undefined) {
        result = {
          verdict: "waived",
          evidence: result.evidence,
          mandateProof: waiver,
          waiverReason: `Waived by verified Mandate proof (${waiver.scope})`,
          ...(result.legacyReceipt !== undefined ? { legacyReceipt: result.legacyReceipt } : {}),
        };
      }
    }

    const att = await emitAttestation({
      subject_sha: gitCtx.subjectSha,
      check_id: req.check_id,
      pack: req.pack,
      verdict: result.verdict,
      actor: gitCtx.actor,
      evidence: result.evidence,
      ...(result.mandateProof !== undefined ? { mandate_proof: result.mandateProof } : {}),
      ...(policySha !== undefined ? { policy_sha: policySha } : {}),
      ...(req.rule_ids.length > 0 ? { rule_ids: req.rule_ids } : {}),
      ...(result.waiverReason !== undefined ? { waiver_reason: result.waiverReason } : {}),
      ...(result.legacyReceipt !== undefined ? { legacy_receipt: result.legacyReceipt } : {}),
    });
    attestations.push(att);
  }

  const bundle = await buildAttestationBundle({
    subject_sha: gitCtx.subjectSha,
    ...(policySha !== undefined ? { policy_sha: policySha } : {}),
    attestations,
  });
  const uploads = options.hosted !== undefined && signed.length > 0 ? await uploadAttestations(options.hosted, signed) : [];
  // Signed or not: a signed upload can be refused, or find no stored pass to disagree with.
  const unreported = options.hosted !== undefined && reports.length > 0 ? await reportAuditMismatches(options.hosted, reports) : [];
  return { bundle, signed, mismatches, warnings: [...(preflight?.warnings ?? []), ...uploads, ...unreported] };
}
