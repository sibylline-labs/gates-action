/**
 * `receipt-verify` check kind and `gates-policy@2` `receipt:<gate>` executor.
 *
 * Orchestrates issue resolution, local or hosted `gates-contract/v1` receipt
 * loading, pure receipt evaluation, gzip `artifact.copy` verification, and
 * optional Tier-2 `MandateStamp` JWKS verification.
 */

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ReceiptVerifyCheckDefinition } from "../core/check-pack";
import type { GatesErrorCode } from "../core/errors";
import { verifyMandateStamp } from "../core/mandate-verify";
import { ISSUE_KEY_RE, evaluateStoredReceipt, extractIssueKeyFromText } from "../core/receipt";
import { extractIssueFromGithubEvent, loadLocalReceipts, loadRemoteReceipts, verifyArtifactCopy } from "./receipt-io";
import type { CheckExecutionResult, CheckRunContext, ReceiptCacheEntry } from "./types";

function fail(
  code: GatesErrorCode,
  summary: string,
  message = summary,
  details?: Readonly<Record<string, unknown>>,
): CheckExecutionResult {
  return {
    verdict: "fail",
    evidence: {
      kind: "inline",
      summary,
      ...(details !== undefined ? { details } : {}),
      diagnostics: [{ code, severity: "error", message }],
    },
  };
}

function resolveIssueKey(check: ReceiptVerifyCheckDefinition, ctx: CheckRunContext): string | null {
  const explicit = check.issue ?? ctx.issue ?? ctx.receiptDefaults?.issue;
  if (explicit !== undefined) return ISSUE_KEY_RE.test(explicit) ? explicit : null;
  const fromEvent = extractIssueFromGithubEvent(ctx.env.GITHUB_EVENT_PATH);
  if (fromEvent !== null) return fromEvent;
  return extractIssueKeyFromText(ctx.branch).key;
}

type ResolvedSource =
  | { readonly kind: "file"; readonly path: string }
  | { readonly kind: "http"; readonly storeUrl: string }
  | { readonly error: string; readonly code: GatesErrorCode };

function resolveSource(check: ReceiptVerifyCheckDefinition, ctx: CheckRunContext): ResolvedSource {
  if (check.receipt_path !== undefined && check.store_url !== undefined) {
    return { code: "receipt_source_missing", error: "Check cannot specify both receipt_path and store_url" };
  }
  if (check.receipt_path !== undefined) return { kind: "file", path: resolve(ctx.cwd, check.receipt_path) };
  if (check.store_url !== undefined) return { kind: "http", storeUrl: check.store_url };
  if (ctx.receiptsPath !== undefined && ctx.receiptStoreUrl !== undefined) {
    return { code: "receipt_source_missing", error: "Cannot specify both --receipts and --receipt-store" };
  }
  if (ctx.receiptsPath !== undefined) return { kind: "file", path: resolve(ctx.cwd, ctx.receiptsPath) };
  if (ctx.receiptStoreUrl !== undefined) return { kind: "http", storeUrl: ctx.receiptStoreUrl };
  if (ctx.receiptDefaults?.path !== undefined) return { kind: "file", path: resolve(ctx.cwd, ctx.receiptDefaults.path) };
  if (ctx.receiptDefaults?.store_url !== undefined) return { kind: "http", storeUrl: ctx.receiptDefaults.store_url };
  const envUrl = ctx.env.GATES_RECEIPT_STORE_URL?.trim();
  if (envUrl !== undefined && envUrl.length > 0) return { kind: "http", storeUrl: envUrl };
  return {
    code: "receipt_source_missing",
    error: "No receipt source configured (supply --receipts, --receipt-store, policy receipts config, or GATES_RECEIPT_STORE_URL)",
  };
}

export async function runReceiptVerifyCheck(
  check: ReceiptVerifyCheckDefinition,
  ctx: CheckRunContext,
): Promise<CheckExecutionResult> {
  const issue = resolveIssueKey(check, ctx);
  if (issue === null) {
    return fail(
      "receipt_issue_missing",
      `Could not resolve an issue key for receipt:${check.gate}`,
      "Supply --issue, policy issue, PR branch/title key, or git branch key",
      { gate: check.gate },
    );
  }
  const source = resolveSource(check, ctx);
  if ("error" in source) return fail(source.code, source.error, source.error, { gate: check.gate, issue });

  const cache = ctx.receiptCache ?? new Map<string, ReceiptCacheEntry>();
  const loaded =
    source.kind === "file"
      ? loadLocalReceipts(source.path, cache)
      : await loadRemoteReceipts(source.storeUrl, issue, check, ctx, cache);
  if (!loaded.ok) return fail(loaded.code, loaded.detail, loaded.detail, { gate: check.gate, issue });

  const outcome = await evaluateStoredReceipt(loaded.collection, {
    gate: check.gate,
    issue,
    ...(check.allow_skipped !== undefined ? { allowSkipped: check.allow_skipped } : {}),
    ...(check.require_human_grant !== undefined ? { requireHumanGrant: check.require_human_grant } : {}),
  });
  if (!outcome.ok) return fail(outcome.code, outcome.summary, outcome.detail, { gate: check.gate, issue });

  const copyErr = await verifyArtifactCopy(outcome.receipt);
  if (copyErr !== null) {
    return fail("receipt_tampered", `Receipt ${check.gate} on ${issue} failed artifact copy verification`, copyErr, {
      gate: check.gate,
      issue,
    });
  }

  let mandateProof = outcome.mandateProof;
  const jwksPath = check.jwks_path ?? ctx.receiptDefaults?.jwks_path;
  if (jwksPath !== undefined && outcome.receipt.mandate !== undefined) {
    const absJwks = resolve(ctx.cwd, jwksPath);
    if (!existsSync(absJwks)) {
      return fail("mandate_verification_failed", `JWKS file not found: ${absJwks}`, `JWKS file not found: ${absJwks}`, {
        gate: check.gate,
        issue,
      });
    }
    let jwks: unknown;
    try {
      jwks = JSON.parse(readFileSync(absJwks, "utf8")) as unknown;
    } catch {
      return fail("mandate_verification_failed", `Invalid JWKS JSON: ${absJwks}`, "Invalid JWKS JSON", {
        gate: check.gate,
        issue,
      });
    }
    const expectedOrgId = check.expected_org_id ?? ctx.receiptDefaults?.expected_org_id;
    const expectedIssuer = check.expected_issuer ?? ctx.receiptDefaults?.expected_issuer;
    const stampCheck = await verifyMandateStamp(outcome.receipt.mandate, jwks, {
      ...(expectedOrgId !== undefined ? { expectedOrgId } : {}),
      ...(expectedIssuer !== undefined ? { expectedIssuer } : {}),
    });
    if (!stampCheck.verified) {
      return fail(
        "mandate_verification_failed",
        `Receipt MandateStamp rejected (${stampCheck.reason})`,
        `Stamp verification failed: ${stampCheck.reason}`,
        { gate: check.gate, issue },
      );
    }
    mandateProof = {
      kind: "mandate-stamp@1",
      chain_digest: stampCheck.chain_digest,
      scope: stampCheck.scope,
      kid: stampCheck.kid,
      ...(stampCheck.iss !== undefined ? { issuer: stampCheck.iss } : {}),
    };
  }

  return {
    verdict: outcome.verdict,
    evidence: {
      kind: "inline",
      summary: outcome.summary,
      details: {
        gate: outcome.receipt.gate,
        issue: outcome.receipt.issue,
        schema: outcome.receipt.schema,
        receipt_verdict: outcome.receipt.verdict,
        source: outcome.receipt.source,
        actor: outcome.receipt.actor,
        artifact_sha256: outcome.receipt.artifact_sha256,
        ...(outcome.receipt.record_sha256 !== undefined ? { record_sha256: outcome.receipt.record_sha256 } : {}),
        ...(outcome.receipt.comment_id !== undefined ? { comment_id: outcome.receipt.comment_id } : {}),
      },
    },
    legacyReceipt: outcome.receipt.legacy_receipt,
    ...(mandateProof !== undefined ? { mandateProof } : {}),
    ...(outcome.waiverReason !== undefined ? { waiverReason: outcome.waiverReason } : {}),
  };
}
