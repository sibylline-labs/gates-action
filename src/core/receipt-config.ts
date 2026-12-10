/**
 * Shared pure configuration & policy validators for stored gate-receipt checks
 * (`check-pack@1` `receipt-verify` and `gates-policy@2` `receipt` requirements).
 */

import { GatesError, type GatesErrorCode } from "./errors";

export const GATE_NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const ISSUE_KEY_RE = /^[A-Z][A-Z0-9]*-[0-9]+$/;
const REF_KEY_RE = /(?:^|\/)([a-z]{2,5}-[0-9]+)(?:-|$)/i;
const TITLE_KEY_RE = /\b([A-Z]{2,5}-[0-9]+)\b/;

export interface ReceiptSharedOptions {
  readonly issue?: string;
  readonly receipt_path?: string;
  readonly store_url?: string;
  readonly token_env?: string;
  readonly jwks_path?: string;
  readonly expected_org_id?: string;
  readonly expected_issuer?: string;
  readonly allow_skipped?: boolean;
  readonly require_human_grant?: boolean;
  readonly allow_insecure_http?: boolean;
}

export interface PolicyReceiptsConfig {
  readonly issue?: string;
  readonly path?: string;
  readonly store_url?: string;
  readonly token_env?: string;
  readonly jwks_path?: string;
  readonly expected_org_id?: string;
  readonly expected_issuer?: string;
  readonly allow_insecure_http?: boolean;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function optStr(obj: Record<string, unknown>, key: string, ctx: string, code: GatesErrorCode): string | undefined {
  const v = obj[key];
  if (v === undefined) return undefined;
  if (typeof v !== "string" || v.length === 0) throw new GatesError(code, `${ctx}.${key} must be a non-empty string`);
  return v;
}

function optBool(obj: Record<string, unknown>, key: string, ctx: string, code: GatesErrorCode): boolean | undefined {
  const v = obj[key];
  if (v === undefined) return undefined;
  if (typeof v !== "boolean") throw new GatesError(code, `${ctx}.${key} must be a boolean`);
  return v;
}

export function validateReceiptOptions(
  raw: Record<string, unknown>,
  ctx: string,
  code: GatesErrorCode,
  extraAllowed: ReadonlyArray<string>,
): ReceiptSharedOptions {
  if (raw.token !== undefined) {
    throw new GatesError(code, `${ctx}.token is forbidden in YAML; use token_env instead`);
  }
  const allowed = new Set([
    "issue", "receipt_path", "store_url", "token_env", "jwks_path",
    "expected_org_id", "expected_issuer", "allow_skipped", "require_human_grant", "allow_insecure_http",
    ...extraAllowed,
  ]);
  for (const key of Object.keys(raw)) {
    if (!allowed.has(key)) throw new GatesError(code, `${ctx} has unknown field "${key}"`);
  }
  const issue = optStr(raw, "issue", ctx, code);
  if (issue !== undefined && !ISSUE_KEY_RE.test(issue)) {
    throw new GatesError(code, `${ctx}.issue must be an issue key (e.g. ABC-123)`);
  }
  const receipt_path = optStr(raw, "receipt_path", ctx, code);
  const store_url = optStr(raw, "store_url", ctx, code);
  if (receipt_path !== undefined && store_url !== undefined) {
    throw new GatesError(code, `${ctx} cannot specify both receipt_path and store_url`);
  }
  const token_env = optStr(raw, "token_env", ctx, code);
  const jwks_path = optStr(raw, "jwks_path", ctx, code);
  const expected_org_id = optStr(raw, "expected_org_id", ctx, code);
  const expected_issuer = optStr(raw, "expected_issuer", ctx, code);
  const allow_skipped = optBool(raw, "allow_skipped", ctx, code);
  const require_human_grant = optBool(raw, "require_human_grant", ctx, code);
  const allow_insecure_http = optBool(raw, "allow_insecure_http", ctx, code);
  return {
    ...(issue !== undefined ? { issue } : {}),
    ...(receipt_path !== undefined ? { receipt_path } : {}),
    ...(store_url !== undefined ? { store_url } : {}),
    ...(token_env !== undefined ? { token_env } : {}),
    ...(jwks_path !== undefined ? { jwks_path } : {}),
    ...(expected_org_id !== undefined ? { expected_org_id } : {}),
    ...(expected_issuer !== undefined ? { expected_issuer } : {}),
    ...(allow_skipped !== undefined ? { allow_skipped } : {}),
    ...(require_human_grant !== undefined ? { require_human_grant } : {}),
    ...(allow_insecure_http !== undefined ? { allow_insecure_http } : {}),
  };
}

export function validatePolicyReceiptsConfig(raw: unknown): PolicyReceiptsConfig {
  if (!isRecord(raw)) throw new GatesError("policy_invalid", "receipts must be an object");
  if (raw.token !== undefined) throw new GatesError("policy_invalid", "receipts.token is forbidden in YAML; use token_env instead");
  const allowed = new Set(["issue", "path", "store_url", "token_env", "jwks_path", "expected_org_id", "expected_issuer", "allow_insecure_http"]);
  for (const key of Object.keys(raw)) {
    if (!allowed.has(key)) throw new GatesError("policy_invalid", `receipts has unknown field "${key}"`);
  }
  const issue = optStr(raw, "issue", "receipts", "policy_invalid");
  if (issue !== undefined && !ISSUE_KEY_RE.test(issue)) throw new GatesError("policy_invalid", "receipts.issue must be an issue key");
  const path = optStr(raw, "path", "receipts", "policy_invalid");
  const store_url = optStr(raw, "store_url", "receipts", "policy_invalid");
  if (path !== undefined && store_url !== undefined) throw new GatesError("policy_invalid", "receipts cannot specify both path and store_url");
  const token_env = optStr(raw, "token_env", "receipts", "policy_invalid");
  const jwks_path = optStr(raw, "jwks_path", "receipts", "policy_invalid");
  const expected_org_id = optStr(raw, "expected_org_id", "receipts", "policy_invalid");
  const expected_issuer = optStr(raw, "expected_issuer", "receipts", "policy_invalid");
  const allow_insecure_http = optBool(raw, "allow_insecure_http", "receipts", "policy_invalid");
  return {
    ...(issue !== undefined ? { issue } : {}),
    ...(path !== undefined ? { path } : {}),
    ...(store_url !== undefined ? { store_url } : {}),
    ...(token_env !== undefined ? { token_env } : {}),
    ...(jwks_path !== undefined ? { jwks_path } : {}),
    ...(expected_org_id !== undefined ? { expected_org_id } : {}),
    ...(expected_issuer !== undefined ? { expected_issuer } : {}),
    ...(allow_insecure_http !== undefined ? { allow_insecure_http } : {}),
  };
}

/** Monotone intersection of two matched policy receipt requirements for the same gate. */
export function mergeReceiptOptions<T extends ReceiptSharedOptions & { readonly gate: string }>(a: T, b: T): T {
  const pickSame = <K extends "issue" | "receipt_path" | "store_url" | "token_env" | "jwks_path" | "expected_org_id" | "expected_issuer">(k: K): string | undefined => {
    if (a[k] !== undefined && b[k] !== undefined && a[k] !== b[k]) {
      throw new GatesError("policy_invalid", `Conflicting ${k} across matched rules for receipt:${a.gate}`);
    }
    return a[k] ?? b[k];
  };
  const receipt_path = pickSame("receipt_path");
  const store_url = pickSame("store_url");
  if (receipt_path !== undefined && store_url !== undefined) {
    throw new GatesError("policy_invalid", `Conflicting receipt_path and store_url across matched rules for receipt:${a.gate}`);
  }
  const allow_skipped = a.allow_skipped === false || b.allow_skipped === false ? false : (a.allow_skipped ?? b.allow_skipped);
  const require_human_grant = a.require_human_grant === true || b.require_human_grant === true ? true : (a.require_human_grant ?? b.require_human_grant);
  const allow_insecure_http = a.allow_insecure_http === false || b.allow_insecure_http === false ? false : (a.allow_insecure_http ?? b.allow_insecure_http);
  const issue = pickSame("issue");
  const token_env = pickSame("token_env");
  const jwks_path = pickSame("jwks_path");
  const expected_org_id = pickSame("expected_org_id");
  const expected_issuer = pickSame("expected_issuer");
  return {
    ...a,
    ...(issue !== undefined ? { issue } : {}),
    ...(receipt_path !== undefined ? { receipt_path } : {}),
    ...(store_url !== undefined ? { store_url } : {}),
    ...(token_env !== undefined ? { token_env } : {}),
    ...(jwks_path !== undefined ? { jwks_path } : {}),
    ...(expected_org_id !== undefined ? { expected_org_id } : {}),
    ...(expected_issuer !== undefined ? { expected_issuer } : {}),
    ...(allow_skipped !== undefined ? { allow_skipped } : {}),
    ...(require_human_grant !== undefined ? { require_human_grant } : {}),
    ...(allow_insecure_http !== undefined ? { allow_insecure_http } : {}),
  };
}

export function extractIssueKeyFromText(ref?: string, title?: string): { readonly key: string | null; readonly from: "ref" | "title" | "none" } {
  if (ref !== undefined) {
    const m = REF_KEY_RE.exec(ref);
    if (m !== null) return { key: m[1]!.toUpperCase(), from: "ref" };
  }
  if (title !== undefined) {
    const m = TITLE_KEY_RE.exec(title);
    if (m !== null) return { key: m[1]!, from: "title" };
  }
  return { key: null, from: "none" };
}

export function isHumanGrant(authorized: string | undefined): boolean {
  return typeof authorized === "string" && authorized.trim().length > 0 && !authorized.startsWith("doctrine:") && !authorized.startsWith("repo:");
}
