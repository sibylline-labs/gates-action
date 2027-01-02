/**
 * The hosted attestation cache's wire contract (`gates-attestations/v1`) as this client reads it.
 * A hit carries a signed record, which is as untrusted as a file: only the local verifier can
 * turn it into a skip.
 */

export const HOSTED_CONTRACT = "gates-attestations/v1" as const;
export const HOSTED_TARGETS_MAX = 100;

export interface HostedTarget {
  readonly check_id: string;
  readonly pack: string;
  readonly inputs_sha: string;
  readonly env_digest: string;
  readonly min_tier: "tier-a" | "tier-b" | "tier-c";
  readonly max_age_seconds?: number;
}

/**
 * A re-run that did not pass although a signed record says it did. It rides the upload route, is
 * unsigned, and is a notice only: the server stores nothing and no lookup ever answers from it.
 */
export interface AuditMismatchReport {
  readonly schema: "gate-audit-mismatch@1";
  readonly check_id: string;
  readonly pack: string;
  readonly subject_sha: string;
  readonly inputs_sha: string;
  readonly env_digest: string;
  readonly prior_attestation_sha: string;
}

export type HostedResult =
  | { readonly status: "hit"; readonly attestation: unknown }
  | { readonly status: "miss"; readonly reason: string };

const REASON_RE = /^[a-z_]{1,64}$/;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * `<base>/v1/gates/attestations<suffix>`. A bearer is sent there, so the base must be `https`
 * (or loopback `http`) and name its own credentials nowhere.
 */
export function hostedEndpoint(apiUrl: string, suffix: "" | "/lookup"): string | { readonly error: string } {
  let url: URL;
  try {
    url = new URL(apiUrl);
  } catch {
    return { error: "Malformed --api-url" };
  }
  if (url.username !== "" || url.password !== "") return { error: "--api-url must not embed credentials" };
  const loopback = url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]";
  if (url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) {
    return { error: `Refusing insecure --api-url protocol "${url.protocol}" (use https:// or loopback)` };
  }
  const base = url.pathname.replace(/\/+$/, "").replace(/\/v1\/gates\/attestations$/, "");
  url.pathname = `${base}/v1/gates/attestations${suffix}`;
  url.search = "";
  url.hash = "";
  return url.toString();
}

/** One result per target, in the order asked, or `null` when the reply is anything else. */
export function parseLookupReply(raw: unknown, targets: ReadonlyArray<HostedTarget>): ReadonlyArray<HostedResult> | null {
  if (!isRecord(raw) || raw.contract !== HOSTED_CONTRACT || !Array.isArray(raw.results) || raw.results.length !== targets.length) return null;
  const results: Array<HostedResult> = [];
  for (const [i, item] of raw.results.entries()) {
    if (!isRecord(item) || item.check_id !== targets[i]!.check_id) return null;
    if (item.status === "hit" && isRecord(item.attestation)) results.push({ status: "hit", attestation: item.attestation });
    else if (item.status === "miss" && typeof item.reason === "string" && REASON_RE.test(item.reason)) {
      results.push({ status: "miss", reason: item.reason });
    } else return null;
  }
  return results;
}
