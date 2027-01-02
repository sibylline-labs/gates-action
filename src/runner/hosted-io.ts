/**
 * HTTP for the hosted attestation cache and for a pinned `jwks_url`. A redirect is refused, so the
 * bearer reaches only the configured host, and every body is bounded. Nothing here throws.
 */

import { HeraHttp } from "@sibylline-labs/hera/http";
import * as Effect from "effect/Effect";
import { buildAttestationBundleV3, type GateAttestationV3 } from "../core/attestation-v3";
import { hostedEndpoint, HOSTED_TARGETS_MAX, parseLookupReply, type AuditMismatchReport, type HostedResult, type HostedTarget } from "../core/attestation-hosted";
import { GatesError } from "../core/errors";

export interface HostedOptions {
  readonly apiUrl: string;
  readonly token: string;
  /** Fail the run, rather than run every check, when the cache cannot be read. */
  readonly requireCache?: boolean;
  readonly timeoutMs?: number;
}

export type Reply<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly detail: string };

const TIMEOUT_MS = 10_000;
const LOOKUP_REPLY_MAX_BYTES = 16 * 1024 * 1024;
const SMALL_REPLY_MAX_BYTES = 64 * 1024;
/** Under the server's 256 KiB request cap, leaving room for the bundle's own fields. */
const UPLOAD_CHUNK_MAX_BYTES = 200 * 1024;
const CODE_RE = /^[a-z0-9_]{1,64}$/;

const fail = (detail: string): Reply<never> => ({ ok: false, detail });

function errorCode(body: string): string {
  try {
    const data = JSON.parse(body) as { code?: unknown } | null;
    return typeof data?.code === "string" && CODE_RE.test(data.code) ? `, ${data.code}` : "";
  } catch {
    return "";
  }
}

interface Exchange {
  readonly url: string;
  readonly token?: string;
  readonly body?: string;
  readonly timeoutMs: number;
  readonly maxBytes: number;
}

function exchangeJson({ url, token, body, timeoutMs, maxBytes }: Exchange): Promise<Reply<unknown>> {
  const exchange = HeraHttp.requestBytes({
    url,
    method: body === undefined ? "GET" : "POST",
    headers: {
      accept: "application/json, application/problem+json",
      ...(token !== undefined ? { authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
    },
    ...(body !== undefined ? { body } : {}),
    redirect: "refuse",
    timeoutMs,
    maxBytes,
  }).pipe(
    Effect.map((res): Reply<unknown> => {
      try {
        return { ok: true, value: JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(res.bytes)) as unknown };
      } catch {
        return fail(`malformed reply (HTTP ${res.status})`);
      }
    }),
    Effect.catch((error): Effect.Effect<Reply<unknown>> => {
      const { status } = error;
      const reason = error._tag === "HeraHttpError" ? error.reason : undefined;
      if (reason === "RedirectRefused") return Effect.succeed(fail(`refused a redirect (HTTP ${status})`));
      if (reason === "Timeout") return Effect.succeed(fail("timed out"));
      if (status !== undefined) {
        const text = error._tag === "HeraHttpError" ? (error.body ?? "") : "";
        return Effect.succeed(fail(`HTTP ${status}${errorCode(text)}`));
      }
      return Effect.succeed(fail(reason === "PayloadTooLarge" ? "reply over the size limit" : "network error"));
    }),
  );
  // A token that is not a legal header value rejects instead of failing typed.
  return Effect.runPromise(exchange).catch(() => fail("request could not be sent"));
}

function endpointOrThrow(apiUrl: string, suffix: "" | "/lookup"): string {
  const endpoint = hostedEndpoint(apiUrl, suffix);
  if (typeof endpoint !== "string") throw new GatesError("http_url_invalid", endpoint.error);
  return endpoint;
}

/** Refuses a URL the bearer must not go to, before any check runs. */
export function assertHostedUrl(hosted: HostedOptions): void {
  endpointOrThrow(hosted.apiUrl, "");
}

/** One result per target. Any chunk that fails fails the whole lookup. */
export async function lookupAttestations(hosted: HostedOptions, targets: ReadonlyArray<HostedTarget>): Promise<Reply<ReadonlyArray<HostedResult>>> {
  const url = endpointOrThrow(hosted.apiUrl, "/lookup");
  const results: Array<HostedResult> = [];
  for (let at = 0; at < targets.length; at += HOSTED_TARGETS_MAX) {
    const chunk = targets.slice(at, at + HOSTED_TARGETS_MAX);
    const reply = await exchangeJson({
      url,
      token: hosted.token,
      body: JSON.stringify({ targets: chunk }),
      timeoutMs: hosted.timeoutMs ?? TIMEOUT_MS,
      maxBytes: LOOKUP_REPLY_MAX_BYTES,
    });
    if (!reply.ok) return reply;
    const parsed = parseLookupReply(reply.value, chunk);
    if (parsed === null) return fail("reply does not follow gates-attestations/v1");
    results.push(...parsed);
  }
  return { ok: true, value: results };
}

/** Stores signed records. Returns what went wrong; a failed upload never fails a run. */
export async function uploadAttestations(hosted: HostedOptions, records: ReadonlyArray<GateAttestationV3>): Promise<ReadonlyArray<string>> {
  const url = endpointOrThrow(hosted.apiUrl, "");
  const chunks: Array<Array<GateAttestationV3>> = [];
  let size = 0;
  for (const record of records) {
    const bytes = new TextEncoder().encode(JSON.stringify(record)).byteLength;
    const last = chunks.at(-1);
    if (last === undefined || last.length >= HOSTED_TARGETS_MAX || size + bytes > UPLOAD_CHUNK_MAX_BYTES) {
      chunks.push([record]);
      size = bytes;
    } else {
      last.push(record);
      size += bytes;
    }
  }
  const failures: Array<string> = [];
  for (const chunk of chunks) {
    const reply = await exchangeJson({
      url,
      token: hosted.token,
      body: JSON.stringify(await buildAttestationBundleV3(chunk)),
      timeoutMs: hosted.timeoutMs ?? TIMEOUT_MS,
      maxBytes: SMALL_REPLY_MAX_BYTES,
    });
    if (!reply.ok) failures.push(`attestation_upload_failed: ${chunk.length} record(s) not stored (${reply.detail})`);
  }
  return failures;
}

/** Tells the server about audit mismatches. Like an upload, a refusal never fails a run. */
export async function reportAuditMismatches(hosted: HostedOptions, reports: ReadonlyArray<AuditMismatchReport>): Promise<ReadonlyArray<string>> {
  const url = endpointOrThrow(hosted.apiUrl, "");
  const failures: Array<string> = [];
  for (const report of reports) {
    const reply = await exchangeJson({
      url,
      token: hosted.token,
      body: JSON.stringify(report),
      timeoutMs: hosted.timeoutMs ?? TIMEOUT_MS,
      maxBytes: SMALL_REPLY_MAX_BYTES,
    });
    if (!reply.ok) failures.push(`attestation_upload_failed: audit mismatch of ${report.check_id} not reported (${reply.detail})`);
  }
  return failures;
}

/** A key set named by the base ref's trust file. No bearer goes with it. */
export async function fetchJwks(url: string, timeoutMs = TIMEOUT_MS): Promise<Reply<unknown>> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return fail("malformed jwks_url");
  }
  const loopback = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1" || parsed.hostname === "[::1]";
  if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && loopback)) return fail("jwks_url must be https");
  if (parsed.username !== "" || parsed.password !== "") return fail("jwks_url must not embed credentials");
  return exchangeJson({ url: parsed.toString(), timeoutMs, maxBytes: SMALL_REPLY_MAX_BYTES });
}
