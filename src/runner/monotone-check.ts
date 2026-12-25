/**
 * `policy/monotone`: refuses a change that widens the policy it is judged by.
 *
 * A widening passes only under a Mandate a person signed for this act on this
 * pull request (`mandate:surface:widen`), verified against keys the base ref
 * already trusts. Delegated `role:tpm` mandates do not cover that verb, and a
 * plain-text grant on a receipt proves nothing because the change can write it.
 */

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { MandateProofRef } from "../core/attestation";
import { normalizeP256PublicJwk } from "../core/mandate-crypto";
import { mandateScopeCovers, parseMandateScope } from "../core/mandate-scope";
import { MANDATE_OFFLINE_PROOF_VERSION, verifyMandateOfflineProof, verifyMandateStamp } from "../core/mandate-verify";
import type { PolicyDelta } from "../core/policy-monotone";
import { runReceiptVerifyCheck } from "./receipt-check";
import type { CheckExecutionResult, CheckRunContext } from "./types";

export const MONOTONE_CHECK_ID = "policy/monotone";
export const MONOTONE_PACK = "policy-monotone@2";
export const WIDEN_RECEIPT_GATE = "surface-widen";
const WIDEN_SURFACE = "gates-policy";

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** The references that name this change. A `PR-<n>` issue key is skipped: every repository has one, so it names no single change. */
function workRefs(ctx: CheckRunContext): ReadonlyArray<string> {
  const pull = /^refs\/pull\/([1-9][0-9]*)\//.exec(ctx.env.GITHUB_REF ?? "")?.[1];
  const repo = ctx.env.GITHUB_REPOSITORY;
  return [
    ...(pull !== undefined && repo !== undefined && repo.length > 0 ? [`github:${repo}/pull/${pull}`] : []),
    ...(ctx.issue !== undefined && !ctx.issue.startsWith("PR-") ? [`linear:${ctx.issue}`] : []),
  ];
}

const widenScope = (workRef: string): string => `mandate:surface:widen?surface=${WIDEN_SURFACE}&work_ref=${workRef}`;

/** The signed scope must itself name the surface and the pull request, so a broader or older grant cannot be reused. */
function approves(signedScope: string, workRef: string): boolean {
  const params = parseMandateScope(signedScope)?.params;
  return params?.get("surface") === WIDEN_SURFACE && params.get("work_ref") === workRef && mandateScopeCovers(signedScope, widenScope(workRef));
}

function readJson(path: string): unknown {
  if (!existsSync(path)) return undefined;
  try {
    return JSON.parse(readFileSync(path, "utf8")) as unknown;
  } catch {
    return undefined;
  }
}

function baseKeys(ctx: CheckRunContext): { readonly keys: ReadonlyArray<unknown> } | undefined {
  const path = ctx.receiptDefaults?.jwks_path;
  const text = path !== undefined ? ctx.trustFiles?.get(path) : undefined;
  if (text === undefined || text === null) return undefined;
  try {
    const doc = JSON.parse(text) as unknown;
    return isRecord(doc) && Array.isArray(doc.keys) ? { keys: doc.keys } : undefined;
  } catch {
    return undefined;
  }
}

async function verifyWaiver(doc: unknown, ctx: CheckRunContext): Promise<MandateProofRef | undefined> {
  const jwks = baseKeys(ctx);
  if (jwks === undefined || !isRecord(doc)) return undefined;
  for (const workRef of workRefs(ctx)) {
    const requiredScope = widenScope(workRef);
    if (doc.version === MANDATE_OFFLINE_PROOF_VERSION) {
      // An offline proof carries its own root key, so it counts only when the base ref already lists that key.
      const root = normalizeP256PublicJwk(isRecord(doc.root) ? doc.root.public_key_jwk : undefined);
      const pinned = root !== null && jwks.keys.map(normalizeP256PublicJwk).some((key) => key?.x === root.x && key.y === root.y);
      if (!pinned) return undefined;
      const now = ctx.env.GATES_MANDATE_NOW !== undefined ? Number(ctx.env.GATES_MANDATE_NOW) : undefined;
      const proof = await verifyMandateOfflineProof(doc, { requiredScope, ...(now !== undefined ? { now } : {}) });
      if (proof.ok && proof.coveredBy !== null && approves(proof.coveredBy, workRef)) {
        return { kind: MANDATE_OFFLINE_PROOF_VERSION, chain_digest: proof.chainDigest, root_digest: proof.rootDigest, scope: proof.coveredBy, depth: proof.depth };
      }
      continue;
    }
    // One issuer key set signs for many organisations, so a stamp counts only under a pinned organisation.
    const expectedOrgId = ctx.receiptDefaults?.expected_org_id;
    const expectedIssuer = ctx.receiptDefaults?.expected_issuer;
    if (expectedOrgId === undefined) return undefined;
    const stamp = await verifyMandateStamp(doc, jwks, { requiredScope, expectedOrgId, ...(expectedIssuer !== undefined ? { expectedIssuer } : {}) });
    if (stamp.verified && approves(stamp.scope, workRef)) {
      return { kind: "mandate-stamp@1", chain_digest: stamp.chain_digest, scope: stamp.scope, kid: stamp.kid, ...(stamp.iss !== undefined ? { issuer: stamp.iss } : {}) };
    }
  }
  return undefined;
}

export async function runMonotoneCheck(
  deltas: ReadonlyArray<PolicyDelta>,
  waiverProofPath: string | undefined,
  ctx: CheckRunContext,
): Promise<CheckExecutionResult> {
  const line = (d: PolicyDelta): string => `${d.subject} ${d.field}: ${d.detail}`;
  const wider = deltas.filter((d) => d.verdict === "wider");
  const details = { wider: wider.map(line), tighter: deltas.filter((d) => d.verdict === "tighter").map(line) };
  if (wider.length === 0) {
    return { verdict: "pass", evidence: { kind: "inline", summary: `Policy tightened in ${deltas.length} dimension(s)`, details } };
  }
  const evidence = {
    kind: "inline" as const,
    summary: `This change widens the policy in ${wider.length} dimension(s)`,
    details,
    diagnostics: wider.map((d) => ({ code: "policy_widened", severity: "error" as const, message: line(d) })),
  };

  let proof = waiverProofPath !== undefined ? await verifyWaiver(readJson(resolve(ctx.cwd, waiverProofPath)), ctx) : undefined;
  if (proof === undefined) {
    const receipt = await runReceiptVerifyCheck({ id: MONOTONE_CHECK_ID, kind: "receipt-verify", gate: WIDEN_RECEIPT_GATE, allow_skipped: false }, ctx);
    if (receipt.verdict === "pass") proof = await verifyWaiver(receipt.mandateStamp, ctx);
  }
  if (proof === undefined) return { verdict: "fail", evidence };
  return { verdict: "waived", evidence, mandateProof: proof, waiverReason: `Widening approved by verified Mandate (${proof.scope})` };
}
