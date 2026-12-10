/**
 * Pure stored gate-receipt contract (`gate-receipt@v1`/`v2`/`v3`), strict parser,
 * inline evidence digest verifier, and deterministic evaluator.
 */

import type { LegacyReceiptBridge, MandateProofRef } from "./attestation";
import { sha256Hex } from "./canonical";
import { GATE_NAME_RE, ISSUE_KEY_RE, isHumanGrant } from "./receipt-config";

export * from "./receipt-config";

export const GATES_CONTRACT_V1 = "gates-contract/v1" as const;
export const RECEIPT_FILE_MAX_BYTES = 256 * 1024;
export const RECEIPT_LISTING_MAX_BYTES = 8 * 1024 * 1024;
export const RECEIPT_MAX_RECORDS = 1000;
export const ARTIFACT_COPY_MAX_BYTES = 1024 * 1024;
const SHA256_RE = /^[0-9a-f]{64}$/;
const VERDICTS = new Set(["PASS", "AMENDED", "BLOCKING", "SKIPPED"]);
const RECEIPT_SCHEMAS = new Set(["gate-receipt@v1", "gate-receipt@v2", "gate-receipt@v3"]);
const MEDIA_KINDS = new Set(["screenshot", "video"]);

export type GateReceiptVerdict = "PASS" | "AMENDED" | "BLOCKING" | "SKIPPED";
export type GateReceiptSchema = "gate-receipt@v1" | "gate-receipt@v2" | "gate-receipt@v3";
export type GateReceiptSource = "store" | "marker" | "file";

export interface ReceiptArtifactCopy {
  readonly encoding: "gzip+base64";
  readonly content: string;
  readonly bytes: number;
}

export interface NormalizedGateReceipt {
  readonly schema: GateReceiptSchema;
  readonly gate: string;
  readonly issue: string;
  readonly verdict: GateReceiptVerdict;
  readonly actor: string;
  readonly recorded_at: string;
  readonly created_at: string;
  readonly source: GateReceiptSource;
  readonly artifact_sha256: string;
  readonly artifact_copy?: ReceiptArtifactCopy;
  readonly evidence: ReadonlyArray<unknown>;
  readonly authorized?: string;
  readonly reason?: string;
  readonly has_doctrine: boolean;
  readonly mandate?: Readonly<Record<string, unknown>>;
  readonly record_sha256?: string;
  readonly comment_id?: string;
  readonly legacy_receipt: LegacyReceiptBridge;
}

export interface ParsedReceiptCollection {
  readonly receipts: ReadonlyArray<NormalizedGateReceipt>;
  readonly invalidCount: number;
  readonly issue?: string;
}

export type ReceiptEvaluationOutcome =
  | {
      readonly ok: true;
      readonly verdict: "pass" | "waived";
      readonly receipt: NormalizedGateReceipt;
      readonly summary: string;
      readonly waiverReason?: string;
      readonly mandateProof?: MandateProofRef;
    }
  | {
      readonly ok: false;
      readonly code: "receipt_missing" | "receipt_tampered" | "receipt_verdict_failed";
      readonly summary: string;
      readonly detail: string;
      readonly receipt?: NormalizedGateReceipt;
    };

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export function parseGateReceipt(
  raw: unknown,
  meta?: { readonly source?: GateReceiptSource; readonly created_at?: string; readonly record_sha256?: string | null; readonly comment_id?: string },
): NormalizedGateReceipt | { readonly error: string; readonly forgedMandate?: boolean } {
  if (!isRecord(raw) || typeof raw.schema !== "string" || !RECEIPT_SCHEMAS.has(raw.schema)) {
    return { error: "Expected gate-receipt@v1, gate-receipt@v2, or gate-receipt@v3" };
  }
  const source: GateReceiptSource = meta?.source ?? "file";
  if (raw.mandate !== undefined && (raw.schema !== "gate-receipt@v3" || source === "marker")) {
    return { error: "Forged mandate stamp on non-v3 or marker receipt", forgedMandate: true };
  }
  if (
    typeof raw.gate !== "string" || !GATE_NAME_RE.test(raw.gate) ||
    typeof raw.issue !== "string" || !ISSUE_KEY_RE.test(raw.issue) ||
    typeof raw.verdict !== "string" || !VERDICTS.has(raw.verdict) ||
    typeof raw.actor !== "string" || raw.actor.length === 0 ||
    typeof raw.recorded_at !== "string" || raw.recorded_at.length === 0 ||
    !isRecord(raw.artifact) || typeof raw.artifact.sha256 !== "string" || !SHA256_RE.test(raw.artifact.sha256) ||
    !Array.isArray(raw.evidence)
  ) {
    return { error: "Malformed gate-receipt fields" };
  }
  let artifact_copy: ReceiptArtifactCopy | undefined;
  if (raw.artifact.copy !== undefined) {
    const c = raw.artifact.copy;
    if (!isRecord(c) || c.encoding !== "gzip+base64" || typeof c.content !== "string" || typeof c.bytes !== "number" || !Number.isSafeInteger(c.bytes) || c.bytes < 0 || c.bytes > ARTIFACT_COPY_MAX_BYTES) {
      return { error: "Malformed artifact.copy" };
    }
    artifact_copy = { encoding: "gzip+base64", content: c.content, bytes: c.bytes };
  }
  const mandate = isRecord(raw.mandate) ? raw.mandate : undefined;
  const legacy_receipt: LegacyReceiptBridge = {
    issue: raw.issue,
    ...(typeof raw.user_impact === "string" && ["U0", "U1", "U2", "U3"].includes(raw.user_impact) ? { user_impact: raw.user_impact as "U0" | "U1" | "U2" | "U3" } : {}),
    ...(Array.isArray(raw.rubrics) && raw.rubrics.every((x) => typeof x === "string") ? { rubrics: raw.rubrics } : {}),
  };
  return {
    schema: raw.schema as GateReceiptSchema,
    gate: raw.gate,
    issue: raw.issue,
    verdict: raw.verdict as GateReceiptVerdict,
    actor: raw.actor,
    recorded_at: raw.recorded_at,
    created_at: meta?.created_at ?? raw.recorded_at,
    source,
    artifact_sha256: raw.artifact.sha256,
    ...(artifact_copy !== undefined ? { artifact_copy } : {}),
    evidence: raw.evidence,
    ...(typeof raw.authorized === "string" && raw.authorized.length > 0 ? { authorized: raw.authorized } : {}),
    ...(typeof raw.reason === "string" && raw.reason.length > 0 ? { reason: raw.reason } : {}),
    has_doctrine: isRecord(raw.doctrine),
    ...(mandate !== undefined ? { mandate } : {}),
    ...(typeof meta?.record_sha256 === "string" && SHA256_RE.test(meta.record_sha256) ? { record_sha256: meta.record_sha256 } : {}),
    ...(typeof meta?.comment_id === "string" && meta.comment_id.length > 0 ? { comment_id: meta.comment_id } : {}),
    legacy_receipt,
  };
}

export function parseReceiptCollection(
  raw: unknown,
  opts?: { readonly expectedIssue?: string; readonly requireContractEnvelope?: boolean },
): ParsedReceiptCollection | { readonly error: string } {
  if (isRecord(raw) && raw.contract_version === GATES_CONTRACT_V1 && Array.isArray(raw.receipts) && typeof raw.issue === "string") {
    if (opts?.expectedIssue !== undefined && raw.issue !== opts.expectedIssue) {
      return { error: `Receipt store answered issue "${raw.issue}" instead of requested "${opts.expectedIssue}"` };
    }
    if (raw.receipts.length > RECEIPT_MAX_RECORDS) return { error: `Receipt listing exceeds ${RECEIPT_MAX_RECORDS}-record cap` };
    const receipts: Array<NormalizedGateReceipt> = [];
    let invalidCount = typeof raw.invalid === "number" && Number.isInteger(raw.invalid) && raw.invalid >= 0 ? raw.invalid : 0;
    for (const item of raw.receipts) {
      if (!isRecord(item) || item.payload === undefined) { invalidCount += 1; continue; }
      const src: GateReceiptSource = item.source === "marker" ? "marker" : "store";
      const parsed = parseGateReceipt(item.payload, {
        source: src,
        ...(typeof item.created_at === "string" ? { created_at: item.created_at } : {}),
        ...(typeof item.record_sha256 === "string" || item.record_sha256 === null ? { record_sha256: item.record_sha256 } : {}),
        ...(typeof item.comment_id === "string" ? { comment_id: item.comment_id } : {}),
      });
      if ("error" in parsed) invalidCount += 1;
      else receipts.push(parsed);
    }
    return { receipts, invalidCount, issue: raw.issue };
  }
  if (opts?.requireContractEnvelope) return { error: `Expected ${GATES_CONTRACT_V1} receipt listing envelope` };
  const items = Array.isArray(raw) ? raw : [raw];
  if (items.length > RECEIPT_MAX_RECORDS) return { error: `Receipt file exceeds ${RECEIPT_MAX_RECORDS}-record cap` };
  const receipts: Array<NormalizedGateReceipt> = [];
  let invalidCount = 0;
  for (const item of items) {
    const target = isRecord(item) && isRecord(item.payload) ? item.payload : item;
    const src: GateReceiptSource =
      isRecord(item) && item.source === "marker"
        ? "marker"
        : isRecord(item) && typeof item.source === "string" && item.source.length > 0 && item.source !== "file"
          ? "store"
          : "file";
    const parsed = parseGateReceipt(target, {
      source: src,
      ...(isRecord(item) && typeof item.created_at === "string" ? { created_at: item.created_at } : {}),
      ...(isRecord(item) && (typeof item.record_sha256 === "string" || item.record_sha256 === null) ? { record_sha256: item.record_sha256 } : {}),
      ...(isRecord(item) && typeof item.comment_id === "string" ? { comment_id: item.comment_id } : {}),
    });
    if ("error" in parsed) invalidCount += 1;
    else receipts.push(parsed);
  }
  if (receipts.length === 0 && invalidCount > 0) return { error: "No valid gate-receipt@v1/v2/v3 records found" };
  return { receipts, invalidCount };
}

export function selectLatestReceipt(receipts: ReadonlyArray<NormalizedGateReceipt>, issue: string, gate: string): NormalizedGateReceipt | undefined {
  let latest: NormalizedGateReceipt | undefined;
  for (const r of receipts) {
    if (r.issue !== issue || r.gate !== gate) continue;
    if (latest === undefined || r.created_at >= latest.created_at) latest = r;
  }
  return latest;
}

export async function verifyReceiptEvidenceDigests(receipt: NormalizedGateReceipt): Promise<{ readonly ok: true } | { readonly ok: false; readonly detail: string }> {
  for (let i = 0; i < receipt.evidence.length; i++) {
    const item = receipt.evidence[i];
    if (receipt.schema === "gate-receipt@v1") {
      if (typeof item !== "string") return { ok: false, detail: `evidence[${i}] must be a string in gate-receipt@v1` };
      continue;
    }
    if (!isRecord(item) || typeof item.kind !== "string") return { ok: false, detail: `evidence[${i}] is malformed` };
    if (MEDIA_KINDS.has(item.kind)) {
      if (typeof item.asset_url !== "string" || !item.asset_url.startsWith("https://") || typeof item.sha256 !== "string" || !SHA256_RE.test(item.sha256) || typeof item.bytes !== "number" || !Number.isSafeInteger(item.bytes) || item.bytes < 0) {
        return { ok: false, detail: `evidence[${i}] (${item.kind}) has invalid media fields` };
      }
      continue;
    }
    if (item.kind === "review-report") {
      if (!isRecord(item.report) || item.report.verdict !== undefined || typeof item.sha256 !== "string" || !SHA256_RE.test(item.sha256)) {
        return { ok: false, detail: `evidence[${i}] (review-report) has invalid digest or report` };
      }
      continue;
    }
    if (typeof item.content !== "string" || typeof item.sha256 !== "string" || !SHA256_RE.test(item.sha256)) {
      return { ok: false, detail: `evidence[${i}] (${item.kind}) missing content or sha256` };
    }
    if ((await sha256Hex(item.content)) !== item.sha256) {
      return { ok: false, detail: `evidence[${i}] (${item.kind}) digest mismatch` };
    }
  }
  return { ok: true };
}

export async function evaluateStoredReceipt(
  collection: ParsedReceiptCollection,
  opts: { readonly gate: string; readonly issue: string; readonly allowSkipped?: boolean; readonly requireHumanGrant?: boolean },
): Promise<ReceiptEvaluationOutcome> {
  const latest = selectLatestReceipt(collection.receipts, opts.issue, opts.gate);
  if (latest === undefined) {
    return { ok: false, code: "receipt_missing", summary: `Missing stored receipt for ${opts.gate} on ${opts.issue}`, detail: `No valid gate receipt found for (${opts.issue}, ${opts.gate})` };
  }
  const digests = await verifyReceiptEvidenceDigests(latest);
  if (!digests.ok) {
    return { ok: false, code: "receipt_tampered", summary: `Receipt ${opts.gate} on ${opts.issue} failed digest verification`, detail: digests.detail, receipt: latest };
  }
  const stamped = latest.schema === "gate-receipt@v3" && latest.mandate !== undefined && latest.source !== "marker";
  const mandateProof: MandateProofRef | undefined =
    stamped && typeof latest.mandate?.chain_digest === "string" && typeof latest.mandate?.scope === "string"
      ? { kind: "mandate-stamp@1", chain_digest: latest.mandate.chain_digest, scope: latest.mandate.scope }
      : undefined;
  const human = isHumanGrant(latest.authorized);
  if (latest.verdict === "BLOCKING") {
    return { ok: false, code: "receipt_verdict_failed", summary: `Latest ${opts.gate} receipt on ${opts.issue} is BLOCKING`, detail: `Receipt verdict is BLOCKING (actor=${latest.actor})`, receipt: latest };
  }
  if (latest.verdict === "SKIPPED") {
    if (opts.allowSkipped === false) {
      return { ok: false, code: "receipt_verdict_failed", summary: `SKIPPED receipt disallowed for ${opts.gate} on ${opts.issue}`, detail: "Policy sets allow_skipped: false", receipt: latest };
    }
    const granted = stamped || latest.authorized !== undefined || (latest.schema === "gate-receipt@v1" && latest.has_doctrine);
    if (!granted) {
      return { ok: false, code: "receipt_verdict_failed", summary: `Unauthorized SKIPPED receipt for ${opts.gate} on ${opts.issue}`, detail: "SKIPPED receipt carries no authorization grant or server-stamped mandate", receipt: latest };
    }
    if (opts.requireHumanGrant === true && !human && !stamped) {
      return { ok: false, code: "receipt_verdict_failed", summary: `Human grant required for ${opts.gate} on ${opts.issue}`, detail: "SKIPPED receipt carries only a non-human doctrine/repo grant", receipt: latest };
    }
    const waiverReason = latest.reason ?? (stamped ? `Server-stamped mandate (${mandateProof?.scope ?? "mandate"})` : `Authorized skip (${latest.authorized ?? "doctrine"})`);
    return {
      ok: true, verdict: "waived", receipt: latest, waiverReason,
      summary: `Verified SKIPPED receipt for ${opts.gate} on ${opts.issue} (${latest.schema})`,
      ...(mandateProof !== undefined ? { mandateProof } : {}),
    };
  }
  if (opts.requireHumanGrant === true && !human && !stamped) {
    return { ok: false, code: "receipt_verdict_failed", summary: `Human grant required for ${opts.gate} on ${opts.issue}`, detail: "Receipt verdict passed without an explicit human authorization grant", receipt: latest };
  }
  return {
    ok: true, verdict: "pass", receipt: latest,
    summary: `Verified ${latest.verdict} receipt for ${opts.gate} on ${opts.issue} (${latest.schema}, artifact=${latest.artifact_sha256.slice(0, 12)})`,
    ...(mandateProof !== undefined ? { mandateProof } : {}),
  };
}
