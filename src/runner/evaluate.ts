/**
 * Deterministic `evaluateGates()` orchestrator:
 *  - loads gates-policy@2 (gates.yaml) and/or explicit check-pack@1 references
 *  - resolves git context (subject_sha, branch, changedFiles, actor)
 *  - evaluates matched rules in deterministic check_id order
 *  - executes built-in and declarative checks (`shell`, `ast-grep`, `http-probe`, `mandate-verify`)
 *  - optionally applies cryptographically verified Mandate waivers on failure
 *  - emits content-addressed, secret-redacted `gate-attestation@2` bundle
 */

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  buildAttestationBundle,
  emitAttestation,
  type GateAttestationBundle,
  type GateAttestationV2,
  type MandateProofRef,
} from "../core/attestation";
import type { CheckDefinition, CheckPackV1 } from "../core/check-pack";
import { GatesError } from "../core/errors";
import {
  evaluatePolicyRules,
  parseGatesPolicyYaml,
  policySha256,
  type GatesPolicyV2,
  type ResolvedCheckRequirement,
} from "../core/policy";
import { loadCheckPack, runBuiltinCheck } from "../packs/index";
import { runAstGrepCheck } from "./ast-grep-check";
import { resolveGitContext } from "./exec";
import { runHttpProbeCheck } from "./http-probe-check";
import { runMandateVerifyCheck } from "./mandate-check";
import { runReceiptVerifyCheck } from "./receipt-check";
import { runShellCheck } from "./shell-check";
import type { CheckExecutionResult, CheckRunContext, ReceiptCacheEntry } from "./types";

export interface EvaluateGatesOptions {
  readonly cwd: string;
  readonly packs?: ReadonlyArray<string>;
  readonly policyPath?: string;
  readonly checkFilter?: ReadonlyArray<string>;
  readonly baseRef?: string;
  readonly headRef?: string;
  readonly changedFiles?: ReadonlyArray<string>;
  readonly labels?: ReadonlyArray<string>;
  readonly surfaces?: ReadonlyArray<string>;
  readonly actor?: string;
  readonly onboardingUrl?: string;
  readonly mandateProofPath?: string;
  readonly waiverProofPath?: string;
  readonly issue?: string;
  readonly receiptsPath?: string;
  readonly receiptStoreUrl?: string;
  readonly env?: Readonly<Record<string, string | undefined>>;
}

async function tryApplyMandateWaiver(
  checkId: string,
  waiverProofPath: string,
  ctx: CheckRunContext,
): Promise<{ readonly waived: true; readonly proof: MandateProofRef; readonly reason: string } | { readonly waived: false }> {
  const candidates = [
    `mandate:gate:skip?gate=${checkId}`,
    `mandate:gate:waive_evidence?requirement=${checkId}`,
  ];
  for (const requiredScope of candidates) {
    const res = await runMandateVerifyCheck(
      {
        id: `waiver/${checkId}`,
        kind: "mandate-verify",
        proof_path: waiverProofPath,
        required_scope: requiredScope,
      },
      ctx,
    );
    if (res.verdict === "pass" && res.mandateProof !== undefined) {
      return {
        waived: true,
        proof: res.mandateProof,
        reason: `Waived by verified Mandate proof (${res.mandateProof.scope})`,
      };
    }
  }
  return { waived: false };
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

export async function evaluateGates(options: EvaluateGatesOptions): Promise<GateAttestationBundle> {
  const cwd = resolve(options.cwd);
  const env = options.env ?? process.env;
  const loadedPacks = new Map<string, CheckPackV1>();
  const checkDefs = new Map<string, { pack: string; def: CheckDefinition }>();

  const registerPack = (ref: string): CheckPackV1 => {
    const pack = loadCheckPack(ref, cwd);
    loadedPacks.set(pack.pack, pack);
    for (const def of pack.checks) {
      checkDefs.set(def.id, { pack: pack.pack, def });
    }
    return pack;
  };

  let policy: GatesPolicyV2 | undefined;
  let policySha: string | undefined;

  if (options.policyPath !== undefined) {
    const absPolicy = resolve(cwd, options.policyPath);
    if (!existsSync(absPolicy)) {
      throw new GatesError("policy_not_found", `Policy file not found: ${absPolicy}`);
    }
    policy = parseGatesPolicyYaml(readFileSync(absPolicy, "utf8"));
    policySha = await policySha256(policy);
    for (const packRef of policy.packs) {
      registerPack(packRef);
    }
  }

  const explicitPacks: Array<CheckPackV1> = [];
  for (const packRef of options.packs ?? []) {
    explicitPacks.push(registerPack(packRef));
  }

  if (policy === undefined && explicitPacks.length === 0) {
    throw new GatesError(
      "invalid_arguments",
      "Specify at least one --pack <ref> or --policy <file> (e.g. --pack launch-readiness@1)",
    );
  }

  const gitCtx = await resolveGitContext({
    cwd,
    ...(options.baseRef !== undefined ? { baseRef: options.baseRef } : {}),
    ...(options.headRef !== undefined ? { headRef: options.headRef } : {}),
    ...(options.changedFiles !== undefined ? { explicitFiles: options.changedFiles } : {}),
    ...(options.actor !== undefined ? { actorOverride: options.actor } : {}),
    env,
  });

  const requiredMap = new Map<string, ResolvedCheckRequirement>();
  if (policy !== undefined) {
    const resolved = evaluatePolicyRules(policy, loadedPacks, {
      changedFiles: gitCtx.changedFiles,
      labels: options.labels ?? [],
      surfaces: options.surfaces ?? [],
      ...(gitCtx.branch !== undefined ? { branch: gitCtx.branch } : {}),
    });
    for (const req of resolved) requiredMap.set(req.check_id, req);
  }
  for (const pack of explicitPacks) {
    for (const check of pack.checks) {
      if (!requiredMap.has(check.id)) {
        requiredMap.set(check.id, { check_id: check.id, pack: pack.pack, rule_ids: [] });
      }
    }
  }

  const filterSet =
    options.checkFilter !== undefined && options.checkFilter.length > 0
      ? new Set(options.checkFilter)
      : undefined;
  const plan = [...requiredMap.values()]
    .filter((req) => filterSet === undefined || filterSet.has(req.check_id))
    .sort((a, b) => a.check_id.localeCompare(b.check_id));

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
    env,
  };

  const attestations: Array<GateAttestationV2> = [];
  for (const req of plan) {
    let result: CheckExecutionResult;
    if (req.mandate !== undefined) {
      result = await runMandateVerifyCheck(
        {
          id: req.check_id,
          kind: "mandate-verify",
          required_scope: req.mandate.scope,
          ...(req.mandate.proof_path !== undefined ? { proof_path: req.mandate.proof_path } : {}),
          ...(req.mandate.proof_env !== undefined ? { proof_env: req.mandate.proof_env } : {}),
          ...(req.mandate.jwks_path !== undefined ? { jwks_path: req.mandate.jwks_path } : {}),
          ...(req.mandate.expected_rp_id !== undefined ? { expected_rp_id: req.mandate.expected_rp_id } : {}),
          ...(req.mandate.expected_origin !== undefined ? { expected_origin: req.mandate.expected_origin } : {}),
        },
        runCtx,
      );
    } else if (req.receipt !== undefined) {
      const { kind: _ignoredKind, ...receiptFields } = req.receipt;
      result = await runReceiptVerifyCheck({ id: req.check_id, kind: "receipt-verify", ...receiptFields }, runCtx);
    } else {
      const entry = checkDefs.get(req.check_id);
      if (entry === undefined) {
        throw new GatesError("unknown_check", `Check "${req.check_id}" is not registered in any loaded pack`);
      }
      const cfg = policy?.config[req.check_id] ?? {};
      result = await executeCheckDefinition(entry.def, cfg, runCtx);
    }

    if (result.verdict === "fail" && options.waiverProofPath !== undefined) {
      const waiver = await tryApplyMandateWaiver(req.check_id, options.waiverProofPath, runCtx);
      if (waiver.waived) {
        result = {
          verdict: "waived",
          evidence: result.evidence,
          mandateProof: waiver.proof,
          waiverReason: waiver.reason,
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

  return buildAttestationBundle({
    subject_sha: gitCtx.subjectSha,
    ...(policySha !== undefined ? { policy_sha: policySha } : {}),
    attestations,
  });
}
