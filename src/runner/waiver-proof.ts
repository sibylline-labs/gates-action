/**
 * Verifies the Mandate that approves one act on one pull request. It counts only
 * when its signed scope names that act and that pull request, and when it verifies
 * against keys the base ref already trusts. Anything that cannot be checked is refused.
 */

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { MandateProofRef } from "../core/attestation";
import { normalizeP256PublicJwk } from "../core/mandate-crypto";
import { mandateScopeCovers, parseMandateScope } from "../core/mandate-scope";
import { MANDATE_OFFLINE_PROOF_VERSION, verifyMandateOfflineProof, verifyMandateStamp } from "../core/mandate-verify";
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
  if (jwks === undefined || !isRecord(doc)) return undefined;
  for (const workRef of workRefs(ctx)) {
    const requiredScope = `${requirement.act}&work_ref=${workRef}`;
    if (doc.version === MANDATE_OFFLINE_PROOF_VERSION) {
      // An offline proof carries its own root key, so it counts only when the base ref already lists that key.
      const root = normalizeP256PublicJwk(isRecord(doc.root) ? doc.root.public_key_jwk : undefined);
      const pinned = root !== null && jwks.keys.map(normalizeP256PublicJwk).some((key) => key?.x === root.x && key.y === root.y);
      if (!pinned) return undefined;
      const now = ctx.env.GATES_MANDATE_NOW !== undefined ? Number(ctx.env.GATES_MANDATE_NOW) : undefined;
      const proof = await verifyMandateOfflineProof(doc, { requiredScope, ...(now !== undefined ? { now } : {}) });
      if (proof.ok && proof.coveredBy !== null && names(proof.coveredBy, requiredScope) && !(requirement.undelegated && proof.depth > 0)) {
        return { kind: MANDATE_OFFLINE_PROOF_VERSION, chain_digest: proof.chainDigest, root_digest: proof.rootDigest, scope: proof.coveredBy, depth: proof.depth };
      }
      continue;
    }
    // One issuer key set signs for many organisations, so a stamp counts only under a pinned organisation.
    const expectedOrgId = ctx.receiptDefaults?.expected_org_id;
    const expectedIssuer = ctx.receiptDefaults?.expected_issuer;
    if (expectedOrgId === undefined) return undefined;
    const stamp = await verifyMandateStamp(doc, jwks, { requiredScope, expectedOrgId, ...(expectedIssuer !== undefined ? { expectedIssuer } : {}) });
    // A verified stamp's `id` and `root_id` are signed claims; they are equal only for a Mandate nobody delegated.
    if (stamp.verified && names(stamp.scope, requiredScope) && !(requirement.undelegated && doc.id !== doc.root_id)) {
      return { kind: "mandate-stamp@1", chain_digest: stamp.chain_digest, scope: stamp.scope, kid: stamp.kid, ...(stamp.iss !== undefined ? { issuer: stamp.iss } : {}) };
    }
  }
  return undefined;
}
