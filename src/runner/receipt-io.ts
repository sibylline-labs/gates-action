/**
 * Bounded local-file and hosted `gates-contract/v1` HTTP loaders, GitHub event
 * issue-key extraction, and gzip `artifact.copy` integrity verification.
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { sha256Hex } from "../core/canonical";
import type { ReceiptVerifyCheckDefinition } from "../core/check-pack";
import {
  ARTIFACT_COPY_MAX_BYTES,
  RECEIPT_FILE_MAX_BYTES,
  RECEIPT_LISTING_MAX_BYTES,
  RECEIPT_MAX_RECORDS,
  extractIssueKeyFromText,
  parseReceiptCollection,
  type NormalizedGateReceipt,
} from "../core/receipt";
import type { CheckRunContext, ReceiptCacheEntry } from "./types";

const DEFAULT_STORE_TIMEOUT_MS = 20_000;
const EVENT_FILE_MAX_BYTES = 256 * 1024;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function isLoopbackHost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1" || hostname === "[::1]";
}

export function buildReceiptsEndpoint(
  rawStoreUrl: string,
  issue: string,
  allowInsecureHttp: boolean,
): string | { readonly error: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawStoreUrl);
  } catch {
    return { error: "Malformed receipt store URL" };
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    return { error: "Receipt store URL must not embed credentials" };
  }
  const allowed =
    parsed.protocol === "https:" ||
    (parsed.protocol === "http:" && (allowInsecureHttp || isLoopbackHost(parsed.hostname)));
  if (!allowed) {
    return { error: `Refusing insecure receipt store protocol "${parsed.protocol}" (use https:// or loopback)` };
  }
  const cleanPath = parsed.pathname.replace(/\/+$/, "");
  parsed.pathname = cleanPath.endsWith("/v1/gates/receipts") ? cleanPath : `${cleanPath}/v1/gates/receipts`;
  parsed.search = `?issue=${encodeURIComponent(issue)}`;
  return parsed.toString();
}

export function extractIssueFromGithubEvent(eventPath: string | undefined): string | null {
  if (eventPath === undefined || eventPath.length === 0 || !existsSync(eventPath)) return null;
  try {
    const st = statSync(eventPath);
    if (!st.isFile() || st.size > EVENT_FILE_MAX_BYTES) return null;
    const raw = JSON.parse(readFileSync(eventPath, "utf8")) as unknown;
    if (!isRecord(raw) || !isRecord(raw.pull_request)) return null;
    const pr = raw.pull_request;
    const ref = isRecord(pr.head) && typeof pr.head.ref === "string" ? pr.head.ref : undefined;
    const title = typeof pr.title === "string" ? pr.title : undefined;
    return extractIssueKeyFromText(ref, title).key;
  } catch {
    return null;
  }
}

export function loadLocalReceipts(absPath: string, cache: Map<string, ReceiptCacheEntry>): ReceiptCacheEntry {
  const key = `file:${absPath}`;
  const cached = cache.get(key);
  if (cached !== undefined) return cached;
  const put = (entry: ReceiptCacheEntry): ReceiptCacheEntry => {
    cache.set(key, entry);
    return entry;
  };
  if (!existsSync(absPath)) {
    return put({ ok: false, code: "receipt_source_missing", detail: `Receipt path not found: ${absPath}` });
  }
  const st = statSync(absPath);
  const files = st.isDirectory()
    ? readdirSync(absPath).filter((f) => f.endsWith(".json")).sort().map((f) => join(absPath, f))
    : st.isFile()
      ? [absPath]
      : [];
  if (files.length === 0) {
    return put({ ok: false, code: "receipt_missing", detail: `No JSON receipt files found at ${absPath}` });
  }
  if (files.length > RECEIPT_MAX_RECORDS) {
    return put({ ok: false, code: "receipt_tampered", detail: `Receipt directory exceeds ${RECEIPT_MAX_RECORDS}-file cap` });
  }

  const all: Array<NormalizedGateReceipt> = [];
  let invalidCount = 0;
  for (const file of files) {
    const fst = statSync(file);
    if (fst.size > RECEIPT_FILE_MAX_BYTES) {
      return put({ ok: false, code: "receipt_tampered", detail: `Receipt file exceeds ${RECEIPT_FILE_MAX_BYTES}-byte cap: ${file}` });
    }
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(readFileSync(file, "utf8")) as unknown;
    } catch {
      return put({ ok: false, code: "receipt_tampered", detail: `Invalid JSON in receipt file: ${file}` });
    }
    const parsed = parseReceiptCollection(parsedJson);
    if ("error" in parsed) {
      if (files.length === 1) return put({ ok: false, code: "receipt_tampered", detail: parsed.error });
      invalidCount += 1;
      continue;
    }
    all.push(...parsed.receipts);
    invalidCount += parsed.invalidCount;
    if (all.length > RECEIPT_MAX_RECORDS) {
      return put({ ok: false, code: "receipt_tampered", detail: `Receipt directory exceeds ${RECEIPT_MAX_RECORDS}-record cap` });
    }
  }
  return put({ ok: true, collection: { receipts: all, invalidCount } });
}

async function readBoundedJson(
  res: Response,
  maxBytes: number,
): Promise<{ readonly ok: true; readonly data: unknown } | { readonly ok: false; readonly detail: string }> {
  if (res.body === null) return { ok: false, detail: "Empty response body from receipt store" };
  const reader = res.body.getReader();
  const chunks: Array<Uint8Array> = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value === undefined) continue;
      if (total + value.byteLength > maxBytes) {
        await reader.cancel();
        return { ok: false, detail: `Receipt store response exceeded ${maxBytes}-byte cap` };
      }
      chunks.push(value);
      total += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  try {
    return { ok: true, data: JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(merged)) as unknown };
  } catch {
    return { ok: false, detail: "Receipt store returned malformed JSON" };
  }
}

export async function loadRemoteReceipts(
  storeUrl: string,
  issue: string,
  check: ReceiptVerifyCheckDefinition,
  ctx: CheckRunContext,
  cache: Map<string, ReceiptCacheEntry>,
): Promise<ReceiptCacheEntry> {
  const allowInsecure = check.allow_insecure_http ?? ctx.receiptDefaults?.allow_insecure_http ?? false;
  const endpoint = buildReceiptsEndpoint(storeUrl, issue, allowInsecure);
  if (typeof endpoint !== "string") return { ok: false, code: "http_url_invalid", detail: endpoint.error };

  const tokenEnv = check.token_env ?? ctx.receiptDefaults?.token_env;
  const key = `http:${endpoint}|${tokenEnv ?? ""}`;
  const cached = cache.get(key);
  if (cached !== undefined) return cached;
  const put = (entry: ReceiptCacheEntry): ReceiptCacheEntry => {
    cache.set(key, entry);
    return entry;
  };

  const token =
    tokenEnv !== undefined
      ? ctx.env[tokenEnv]?.trim()
      : ctx.env.GATES_RECEIPT_TOKEN?.trim() || ctx.env.ERIS_YAKS_TOKEN?.trim();
  if (token === undefined || token.length === 0) {
    return put({
      ok: false,
      code: "receipt_store_failed",
      detail:
        tokenEnv !== undefined
          ? `Missing bearer token in env ${tokenEnv}`
          : "Missing receipt store bearer token (set GATES_RECEIPT_TOKEN or ERIS_YAKS_TOKEN)",
    });
  }
  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: "GET",
      headers: { authorization: `Bearer ${token}`, accept: "application/json, application/problem+json" },
      redirect: "manual",
      signal: AbortSignal.timeout(check.timeout_ms ?? DEFAULT_STORE_TIMEOUT_MS),
    });
  } catch (err) {
    const name = err instanceof Error ? err.name : "NetworkError";
    return put({ ok: false, code: "receipt_store_failed", detail: `Receipt store request failed (${name})` });
  }
  if (res.status >= 300 && res.status < 400) {
    return put({
      ok: false,
      code: "receipt_store_failed",
      detail: `Refusing HTTP ${res.status} redirect on authenticated receipt store request`,
    });
  }
  if (res.status !== 200) {
    let errCode = `http_${res.status}`;
    const body = await readBoundedJson(res, 64 * 1024);
    if (body.ok && isRecord(body.data) && typeof body.data.code === "string" && body.data.code.length > 0) {
      errCode = body.data.code;
    }
    return put({ ok: false, code: "receipt_store_failed", detail: `Receipt store refused read (HTTP ${res.status}, ${errCode})` });
  }
  const body = await readBoundedJson(res, RECEIPT_LISTING_MAX_BYTES);
  if (!body.ok) return put({ ok: false, code: "receipt_store_failed", detail: body.detail });
  const parsed = parseReceiptCollection(body.data, { expectedIssue: issue, requireContractEnvelope: true });
  if ("error" in parsed) return put({ ok: false, code: "receipt_store_failed", detail: parsed.error });
  return put({ ok: true, collection: parsed });
}

export async function verifyArtifactCopy(receipt: NormalizedGateReceipt): Promise<string | null> {
  const copy = receipt.artifact_copy;
  if (copy === undefined) return null;
  if (copy.content.length > ARTIFACT_COPY_MAX_BYTES * 2) return "artifact.copy payload exceeds size bound";
  try {
    const decoded = gunzipSync(Buffer.from(copy.content, "base64"), { maxOutputLength: ARTIFACT_COPY_MAX_BYTES + 1 });
    if (decoded.byteLength !== copy.bytes || decoded.byteLength > ARTIFACT_COPY_MAX_BYTES) {
      return "artifact.copy decoded length mismatch";
    }
    if ((await sha256Hex(decoded)) !== receipt.artifact_sha256) return "artifact.copy sha256 mismatch";
    return null;
  } catch {
    return "artifact.copy failed bounded gzip verification";
  }
}
