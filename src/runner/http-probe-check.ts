/**
 * `http-probe` check kind executor (`check-pack@1`).
 *
 * Security invariants:
 *  - Rejects insecure `http://` unless loopback (`localhost`, `127.0.0.1`, `[::1]`) or `allow_insecure_http: true`.
 *  - Handles redirects manually (max 5 hops) and strips Authorization/Cookie/auth headers on cross-origin redirect.
 *  - Bounds response body reads to 1 MiB and enforces the timeout on each hop, body included.
 */

import { HeraHttp } from "@sibylline-labs/hera/http";
import * as Effect from "effect/Effect";
import type { AttestationDiagnostic } from "../core/attestation";
import type { HttpProbeCheckDefinition } from "../core/check-pack";
import type { CheckExecutionResult } from "./types";

const MAX_RESPONSE_BYTES = 1024 * 1024;
const MAX_REDIRECTS = 5;
const DEFAULT_HTTP_TIMEOUT_MS = 10_000;
const SENSITIVE_HEADER_RE = /^(?:authorization|proxy-authorization|cookie|x-api-key|x-auth-token)$/i;

function isLoopbackHost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1" || hostname === "[::1]";
}

function validateProbeUrl(rawUrl: string, allowInsecureHttp: boolean): URL | string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return "Malformed URL";
  }
  if (parsed.protocol === "https:") return parsed;
  if (parsed.protocol === "http:" && (allowInsecureHttp || isLoopbackHost(parsed.hostname))) {
    return parsed;
  }
  return `Refusing insecure protocol "${parsed.protocol}" (use https:// or loopback)`;
}

interface ProbeReply {
  readonly status: number;
  readonly location: string | null;
  readonly body: string;
  readonly truncated: boolean;
}

/**
 * One hop: a redirect comes back unread for the caller to re-validate, and a
 * non-2xx status is an ordinary reply because `expect_status` judges it.
 */
function probeOnce(
  url: string,
  method: "GET" | "HEAD" | "POST",
  headers: Readonly<Record<string, string>>,
  timeoutMs: number,
): Promise<ProbeReply> {
  const exchange = HeraHttp.requestBytes({
    url,
    method,
    headers,
    timeoutMs,
    maxBytes: MAX_RESPONSE_BYTES,
    onMaxBytes: "truncate",
    redirect: "manual",
    allowRedirect: true,
  }).pipe(
    Effect.map((res): ProbeReply => ({
      status: res.status,
      location: res.headers.get("location"),
      body: new TextDecoder().decode(res.bytes),
      truncated: res.truncated,
    })),
    Effect.catch((error) => {
      if (error.status === undefined || error.body === undefined) {
        const timedOut = error._tag === "HeraHttpError" && error.reason === "Timeout";
        const cause = error._tag === "HeraHttpError" ? error.cause : undefined;
        const name = timedOut ? "TimeoutError" : cause instanceof Error ? cause.name : "NetworkError";
        return Effect.fail(Object.assign(new Error(name), { name }));
      }
      // The error carries the capped text only, so a body that fills the cap counts as truncated.
      const truncated = new TextEncoder().encode(error.body).byteLength >= MAX_RESPONSE_BYTES;
      return Effect.succeed<ProbeReply>({ status: error.status, location: null, body: error.body, truncated });
    }),
  );
  return Effect.runPromise(exchange);
}

export async function runHttpProbeCheck(
  check: HttpProbeCheckDefinition,
  extra?: { readonly expectJsonFields?: Readonly<Record<string, unknown>> },
): Promise<CheckExecutionResult> {
  const allowInsecure = check.allow_insecure_http === true;
  const initialUrl = validateProbeUrl(check.url, allowInsecure);
  if (typeof initialUrl === "string") {
    return {
      verdict: "fail",
      evidence: {
        kind: "http-probe",
        summary: initialUrl,
        diagnostics: [{ code: "http_url_invalid", severity: "error", message: initialUrl }],
      },
    };
  }

  const timeoutMs = check.timeout_ms ?? DEFAULT_HTTP_TIMEOUT_MS;
  const method = check.method ?? "GET";
  const initialOrigin = initialUrl.origin;
  let currentUrl = initialUrl;
  let headers: Record<string, string> = { ...(check.headers ?? {}) };
  let response: ProbeReply;
  let redirects = 0;

  try {
    while (true) {
      response = await probeOnce(currentUrl.toString(), method, headers, timeoutMs);
      if (response.status >= 300 && response.status < 400) {
        const loc = response.location;
        if (loc === null || redirects >= MAX_REDIRECTS) break;
        const nextUrl = validateProbeUrl(new URL(loc, currentUrl).toString(), allowInsecure);
        if (typeof nextUrl === "string") {
          return {
            verdict: "fail",
            evidence: {
              kind: "http-probe",
              summary: `Unsafe redirect target: ${nextUrl}`,
              diagnostics: [{ code: "http_url_invalid", severity: "error", message: nextUrl }],
            },
          };
        }
        if (nextUrl.origin !== initialOrigin) {
          const stripped: Record<string, string> = {};
          for (const [k, v] of Object.entries(headers)) {
            if (!SENSITIVE_HEADER_RE.test(k)) stripped[k] = v;
          }
          headers = stripped;
        }
        currentUrl = nextUrl;
        redirects += 1;
        continue;
      }
      break;
    }
  } catch (err) {
    const name = err instanceof Error ? err.name : "NetworkError";
    return {
      verdict: "fail",
      evidence: {
        kind: "http-probe",
        summary: `HTTP probe failed (${name})`,
        diagnostics: [{ code: "http_probe_failed", severity: "error", message: `Request error: ${name}` }],
      },
    };
  }

  const { body, truncated } = response;
  const expectedStatuses = check.expect_status ?? [200];
  const diagnostics: Array<AttestationDiagnostic> = [];

  if (!expectedStatuses.includes(response.status)) {
    diagnostics.push({
      code: "http_probe_failed",
      severity: "error",
      message: `Unexpected HTTP status ${response.status} (expected ${expectedStatuses.join(", ")})`,
    });
  }
  // A redirect that is not followed has its body unread, so absence of a marker cannot be shown.
  if (response.status >= 300 && response.status < 400 && (check.forbid_body_contains?.length ?? 0) > 0) {
    diagnostics.push({
      code: "http_probe_failed",
      severity: "error",
      message: `Cannot check forbidden markers on an unfollowed HTTP ${response.status} redirect`,
    });
  }
  const lowerBody = body.toLowerCase();
  for (const needle of check.expect_body_contains ?? []) {
    if (!body.includes(needle)) {
      diagnostics.push({
        code: "http_probe_failed",
        severity: "error",
        message: `Response body missing expected text "${needle}"`,
      });
    }
  }
  for (const forbidden of check.forbid_body_contains ?? []) {
    if (lowerBody.includes(forbidden.toLowerCase())) {
      diagnostics.push({
        code: "http_probe_failed",
        severity: "error",
        message: `Response body contains forbidden marker "${forbidden}"`,
      });
    }
  }
  if (extra?.expectJsonFields !== undefined) {
    try {
      const parsed = JSON.parse(body) as Record<string, unknown>;
      for (const [k, expectedVal] of Object.entries(extra.expectJsonFields)) {
        if (parsed[k] !== expectedVal) {
          diagnostics.push({
            code: "http_probe_failed",
            severity: "error",
            message: `JSON field "${k}" did not match expected value`,
          });
        }
      }
    } catch {
      diagnostics.push({
        code: "http_probe_failed",
        severity: "error",
        message: "Expected JSON response body for expect_json_fields",
      });
    }
  }

  const passed = diagnostics.length === 0;
  return {
    verdict: passed ? "pass" : "fail",
    evidence: {
      kind: "http-probe",
      summary: passed
        ? `HTTP ${response.status} verified for ${currentUrl.origin}${currentUrl.pathname}`
        : `HTTP probe failed (${diagnostics.length} issue(s))`,
      details: {
        status: response.status,
        final_url: currentUrl.toString(),
        redirects,
        body_truncated: truncated,
      },
      ...(diagnostics.length > 0 ? { diagnostics } : {}),
    },
  };
}
