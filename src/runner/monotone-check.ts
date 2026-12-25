/**
 * `policy/monotone`: refuses a change that widens the policy it is judged by.
 *
 * A widening passes only under a Mandate a person signed for this act on this
 * pull request (`mandate:surface:widen`), verified against keys the base ref
 * already trusts. Delegated `role:tpm` mandates do not cover that verb, and a
 * plain-text grant on a receipt proves nothing because the change can write it.
 */

import type { PolicyDelta } from "../core/policy-monotone";
import { runReceiptVerifyCheck } from "./receipt-check";
import type { CheckExecutionResult, CheckRunContext } from "./types";
import { readWaiverProof, verifyWaiverProof, type WaiverRequirement } from "./waiver-proof";

export const MONOTONE_CHECK_ID = "policy/monotone";
export const MONOTONE_PACK = "policy-monotone@2";
export const WIDEN_RECEIPT_GATE = "surface-widen";
/** No role covers this verb, so a delegated Mandate that carries it still traces to a person who granted it. */
const WIDEN: WaiverRequirement = { act: "mandate:surface:widen?surface=gates-policy", undelegated: false };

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

  let proof = waiverProofPath !== undefined ? await verifyWaiverProof(readWaiverProof(waiverProofPath, ctx), WIDEN, ctx) : undefined;
  if (proof === undefined) {
    const receipt = await runReceiptVerifyCheck({ id: MONOTONE_CHECK_ID, kind: "receipt-verify", gate: WIDEN_RECEIPT_GATE, allow_skipped: false }, ctx);
    if (receipt.verdict === "pass") proof = await verifyWaiverProof(receipt.mandateStamp, WIDEN, ctx);
  }
  if (proof === undefined) return { verdict: "fail", evidence };
  return { verdict: "waived", evidence, mandateProof: proof, waiverReason: `Widening approved by verified Mandate (${proof.scope})` };
}
