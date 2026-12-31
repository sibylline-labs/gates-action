/**
 * Verifies the Mandate that approves one act on one pull request. It counts only
 * when its signed scope names that act and that pull request, and when it verifies
 * against keys the base ref already trusts. Anything that cannot be checked is refused.
 */

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { MandateProofRef } from "../core/attestation";
import { mandateScopeCovers, parseMandateScope } from "../core/mandate-scope";
import { verifyPinnedMandate } from "./pinned-mandate";
import type { CheckRunContext } from "./types";

export interface WaiverRequirement {
  /** The act's scope without its `work_ref`, e.g. `mandate:gate:skip?gate=<check_id>`. */
  readonly act: string;
  /** Refuse a delegated Mandate. Set it for any verb a role covers: the role's holder can narrow it to the exact scope, and a stamp does not name its parent. */
  readonly undelegated: boolean;
}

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

/** The signed scope must itself carry the required verb and every required parameter, so a role, a broader grant or an older one cannot be reused. */
function names(signedScope: string, requiredScope: string): boolean {
  const signed = parseMandateScope(signedScope);
  const required = parseMandateScope(requiredScope);
  if (signed === null || required === null || signed.verb !== required.verb) return false;
  return [...required.params].every(([key, value]) => signed.params.get(key) === value) && mandateScopeCovers(signedScope, requiredScope);
}

export function readWaiverProof(path: string, ctx: CheckRunContext): unknown {
  const abs = resolve(ctx.cwd, path);
  if (!existsSync(abs)) return undefined;
  try {
    return JSON.parse(readFileSync(abs, "utf8")) as unknown;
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

export async function verifyWaiverProof(doc: unknown, requirement: WaiverRequirement, ctx: CheckRunContext): Promise<MandateProofRef | undefined> {
  const jwks = baseKeys(ctx);
  if (jwks === undefined) return undefined;
  const { expected_org_id: orgId, expected_issuer: issuer } = ctx.receiptDefaults ?? {};
  const pins = { jwks, ...(orgId !== undefined ? { orgId } : {}), ...(issuer !== undefined ? { issuer } : {}) };
  for (const workRef of workRefs(ctx)) {
    const requiredScope = `${requirement.act}&work_ref=${workRef}`;
    const res = await verifyPinnedMandate(doc, pins, { requiredScope }, ctx);
    if (res.ok && names(res.proof.scope, requiredScope) && !(requirement.undelegated && res.delegated)) return res.proof;
  }
  return undefined;
}
