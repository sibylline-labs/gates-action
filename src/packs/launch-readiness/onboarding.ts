/**
 * `launch-readiness/zero-flag-onboarding` — optional unflagged external-org HTTP
 * smoke probe verifying HTTP 200 onboarding with zero manual feature flags.
 */

import type { HttpProbeCheckDefinition } from "../../core/check-pack";
import { runHttpProbeCheck } from "../../runner/http-probe-check";
import type { CheckExecutionResult, CheckRunContext } from "../../runner/types";

const DEFAULT_LOCKOUT_MARKERS = [
  "feature flag required",
  "not enabled for your organization",
  "waitlist only",
  "invite required",
  "linear workspace required",
];

function stringList(raw: unknown): ReadonlyArray<string> | undefined {
  if (!Array.isArray(raw)) return undefined;
  const items = raw.filter((x): x is string => typeof x === "string" && x.length > 0);
  return items.length > 0 ? items : undefined;
}

export async function runZeroFlagOnboardingCheck(
  config: Readonly<Record<string, unknown>>,
  ctx: CheckRunContext,
): Promise<CheckExecutionResult> {
  const url =
    typeof config.url === "string" && config.url.length > 0
      ? config.url
      : ctx.onboardingUrl ?? ctx.env.GATES_ONBOARDING_URL;
  const required = config.required === true;

  if (url === undefined || url.length === 0) {
    if (required) {
      return {
        verdict: "fail",
        evidence: {
          kind: "http-probe",
          summary: "Onboarding probe is required but no onboarding URL was configured",
          diagnostics: [
            {
              code: "onboarding_url_missing",
              severity: "error",
              message: "Configure onboarding url in gates.yaml or pass --onboarding-url",
            },
          ],
        },
      };
    }
    return {
      verdict: "pass",
      evidence: {
        kind: "http-probe",
        summary: "Optional zero-flag onboarding probe skipped (no onboarding URL configured)",
        details: { configured: false, skipped: true },
      },
    };
  }

  const expectStatus = Array.isArray(config.expect_status)
    ? config.expect_status.filter((n): n is number => typeof n === "number" && Number.isInteger(n))
    : [200];
  const forbidBody = stringList(config.forbid_body_contains) ?? DEFAULT_LOCKOUT_MARKERS;
  const expectBody = stringList(config.expect_body_contains);
  const timeoutMs = typeof config.timeout_ms === "number" ? config.timeout_ms : 10_000;
  const headers: Record<string, string> = {};
  if (typeof config.headers === "object" && config.headers !== null && !Array.isArray(config.headers)) {
    for (const [k, v] of Object.entries(config.headers as Record<string, unknown>)) {
      if (typeof v === "string") headers[k] = v;
    }
  }
  const expectJsonFields =
    typeof config.expect_json_fields === "object" &&
    config.expect_json_fields !== null &&
    !Array.isArray(config.expect_json_fields)
      ? (config.expect_json_fields as Readonly<Record<string, unknown>>)
      : undefined;

  const probe: HttpProbeCheckDefinition = {
    id: "launch-readiness/zero-flag-onboarding",
    kind: "http-probe",
    url,
    method: "GET",
    expect_status: expectStatus.length > 0 ? expectStatus : [200],
    forbid_body_contains: forbidBody,
    timeout_ms: timeoutMs,
    ...(expectBody !== undefined ? { expect_body_contains: expectBody } : {}),
    ...(Object.keys(headers).length > 0 ? { headers } : {}),
    ...(config.allow_insecure_http === true ? { allow_insecure_http: true } : {}),
  };

  return runHttpProbeCheck(probe, expectJsonFields !== undefined ? { expectJsonFields } : undefined);
}
