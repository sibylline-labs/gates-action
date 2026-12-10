/**
 * Pure, zero-dependency `linear:extension` v1 schema validator, HTML-comment
 * serializer (`formatLinearExtension`), and `gate-attestation@2` risk-score
 * mapper (`attestationsToRiskScore`).
 */

import type { GateAttestationBundle, GateAttestationV2 } from "./attestation";
import { GatesError } from "./errors";
import { redact } from "./redact";

export const LINEAR_EXTENSION_VERSION = 1 as const;
export const LINEAR_KNOWN_AGENTS = ["claude", "codex", "linear", "pi", "opencode"] as const;
export type LinearKnownAgent = (typeof LINEAR_KNOWN_AGENTS)[number];
export type LinearAgentId = LinearKnownAgent | (string & {});
export type LinearRiskLevel = 1 | 2 | 3 | 4;

export interface LinearRiskArea {
  readonly name: string;
  readonly level: LinearRiskLevel;
  readonly explanation?: string;
}

export interface LinearRiskScorePlugin {
  readonly plugin: "riskScore";
  readonly level: LinearRiskLevel;
  readonly sha?: string;
  readonly override?: boolean;
  readonly explanations?: ReadonlyArray<string>;
  readonly areas?: ReadonlyArray<LinearRiskArea>;
}

export interface LinearOnBehalfOfPlugin {
  readonly plugin: "onBehalfOf";
  readonly agent: LinearAgentId;
  readonly model?: string;
}

export type LinearExtensionPlugin = LinearRiskScorePlugin | LinearOnBehalfOfPlugin;

export interface LinearExtensionV1 {
  readonly version: typeof LINEAR_EXTENSION_VERSION;
  readonly visible?: boolean;
  readonly plugins: ReadonlyArray<LinearExtensionPlugin>;
}

export interface AttestationsToRiskScoreOptions {
  readonly verdict?: "pass" | "fail";
  readonly sha?: string;
  readonly override?: boolean;
  readonly userImpact?: "U0" | "U1" | "U2" | "U3";
}

const MAX_AREAS = 8;
const MAX_EXPLANATIONS = 8;
const MAX_PLUGINS = 8;
const MAX_AREA_NAME_LEN = 60;
const MAX_EXPLANATION_LEN = 200;
const MAX_AGENT_OR_MODEL_LEN = 200;
const COMMIT_SHA40_RE = /^[0-9a-f]{40}$/;

const ENVELOPE_KEYS = new Set(["version", "visible", "plugins"]);
const ON_BEHALF_OF_KEYS = new Set(["plugin", "agent", "model"]);
const RISK_SCORE_KEYS = new Set(["plugin", "level", "sha", "override", "explanations", "areas"]);
const RISK_AREA_KEYS = new Set(["name", "level", "explanation"]);
const IMPACT_ORDER = { U0: 0, U1: 1, U2: 2, U3: 3 } as const;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function invalid(msg: string): never {
  throw new GatesError("linear_extension_invalid", msg);
}

function assertAllowedKeys(obj: Record<string, unknown>, allowed: ReadonlySet<string>, context: string): void {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) invalid(`Unknown field "${key}" in ${context}`);
  }
}

function parseRiskLevel(v: unknown, field: string): LinearRiskLevel {
  if (typeof v !== "number" || !Number.isInteger(v) || v < 1 || v > 4) invalid(`${field} must be an integer from 1 to 4`);
  return v as LinearRiskLevel;
}

function parseTrimmedString(v: unknown, field: string, maxLen: number, singleLine: boolean): string {
  if (typeof v !== "string") invalid(`${field} must be a string`);
  if (singleLine && /[\r\n]/.test(v)) invalid(`${field} must be a single line`);
  const trimmed = v.trim();
  if (trimmed.length === 0) invalid(`${field} must be non-empty when trimmed`);
  if (trimmed.length > maxLen) invalid(`${field} exceeds ${maxLen} characters (${trimmed.length})`);
  return trimmed;
}

function validateRiskArea(raw: unknown, index: number): LinearRiskArea {
  const ctx = `riskScore.areas[${index}]`;
  if (!isRecord(raw)) invalid(`${ctx} must be an object`);
  assertAllowedKeys(raw, RISK_AREA_KEYS, ctx);
  const name = parseTrimmedString(raw.name, `${ctx}.name`, MAX_AREA_NAME_LEN, true);
  const level = parseRiskLevel(raw.level, `${ctx}.level`);
  const explanation =
    raw.explanation !== undefined ? parseTrimmedString(raw.explanation, `${ctx}.explanation`, MAX_EXPLANATION_LEN, false) : undefined;
  return { name, level, ...(explanation !== undefined ? { explanation } : {}) };
}

function validatePlugin(raw: unknown, index: number): LinearExtensionPlugin {
  const ctx = `plugins[${index}]`;
  if (!isRecord(raw)) invalid(`${ctx} must be an object`);
  if (raw.plugin === "onBehalfOf") {
    assertAllowedKeys(raw, ON_BEHALF_OF_KEYS, `${ctx} (onBehalfOf)`);
    const agent = parseTrimmedString(raw.agent, `${ctx}.agent`, MAX_AGENT_OR_MODEL_LEN, true);
    const model = raw.model !== undefined ? parseTrimmedString(raw.model, `${ctx}.model`, MAX_AGENT_OR_MODEL_LEN, true) : undefined;
    return { plugin: "onBehalfOf", agent, ...(model !== undefined ? { model } : {}) };
  }
  if (raw.plugin === "riskScore") {
    assertAllowedKeys(raw, RISK_SCORE_KEYS, `${ctx} (riskScore)`);
    const level = parseRiskLevel(raw.level, `${ctx}.level`);
    if (raw.sha !== undefined && (typeof raw.sha !== "string" || !COMMIT_SHA40_RE.test(raw.sha))) {
      invalid(`${ctx}.sha must be a 40-character lowercase hexadecimal SHA`);
    }
    if (raw.override !== undefined && typeof raw.override !== "boolean") invalid(`${ctx}.override must be a boolean`);
    let explanations: Array<string> | undefined;
    if (raw.explanations !== undefined) {
      if (!Array.isArray(raw.explanations) || raw.explanations.length > MAX_EXPLANATIONS) {
        invalid(`${ctx}.explanations must be an array of at most ${MAX_EXPLANATIONS} strings`);
      }
      explanations = raw.explanations.map((s, j) => parseTrimmedString(s, `${ctx}.explanations[${j}]`, MAX_EXPLANATION_LEN, false));
    }
    let areas: Array<LinearRiskArea> | undefined;
    if (raw.areas !== undefined) {
      if (!Array.isArray(raw.areas) || raw.areas.length > MAX_AREAS) {
        invalid(`${ctx}.areas must be an array of at most ${MAX_AREAS} objects`);
      }
      areas = raw.areas.map((area, j) => validateRiskArea(area, j));
    }
    return {
      plugin: "riskScore",
      level,
      ...(raw.sha !== undefined ? { sha: raw.sha } : {}),
      ...(raw.override !== undefined ? { override: raw.override } : {}),
      ...(explanations !== undefined ? { explanations } : {}),
      ...(areas !== undefined ? { areas } : {}),
    };
  }
  invalid(`Unsupported linear:extension plugin "${String(raw.plugin)}"`);
}

/** Strictly validate and normalize an untrusted `linear:extension` v1 payload, failing closed on any unknown field or out-of-bounds value. */
export function validateLinearExtension(raw: unknown): LinearExtensionV1 {
  if (!isRecord(raw)) invalid("linear:extension payload must be an object");
  assertAllowedKeys(raw, ENVELOPE_KEYS, "linear:extension");
  if (raw.version !== LINEAR_EXTENSION_VERSION) invalid(`linear:extension version must be ${LINEAR_EXTENSION_VERSION}`);
  if (raw.visible !== undefined && typeof raw.visible !== "boolean") invalid("linear:extension visible must be a boolean");
  if (!Array.isArray(raw.plugins) || raw.plugins.length === 0 || raw.plugins.length > MAX_PLUGINS) {
    invalid(`linear:extension plugins must contain 1..${MAX_PLUGINS} entries`);
  }
  return {
    version: LINEAR_EXTENSION_VERSION,
    ...(raw.visible !== undefined ? { visible: raw.visible } : {}),
    plugins: raw.plugins.map((p, i) => validatePlugin(p, i)),
  };
}

/** Validate and serialize a `linear:extension` v1 block as a single-line HTML comment with lossless `-->` / `--!>` JSON escaping. */
export function formatLinearExtension(input: LinearExtensionV1): string {
  const validated = validateLinearExtension(input);
  const escapedJson = JSON.stringify(validated).replace(/--(!?)>/g, "--$1\\u003e");
  return `<!-- linear:extension ${escapedJson} -->`;
}

function boundLine(raw: string, maxLen: number): string {
  const clean = redact(raw).text.replace(/\s+/g, " ").trim() || "No summary provided";
  return clean.length <= maxLen ? clean : `${clean.slice(0, maxLen - 3).trimEnd()}...`;
}

function checkRiskLevel(att: GateAttestationV2): LinearRiskLevel {
  const isMandate =
    att.evidence.kind === "mandate-verify" || att.check_id.startsWith("mandate/") || att.pack.startsWith("policy-mandate@");
  if (att.verdict === "fail") return isMandate || att.legacy_receipt?.user_impact === "U3" ? 4 : 3;
  if (att.verdict === "waived") return 2;
  const imp = att.legacy_receipt?.user_impact;
  return att.mandate_proof !== undefined || imp === "U2" || imp === "U3" ? 2 : 1;
}

/** Map a `GateAttestationBundle` or `GateAttestationV2[]` into a schema-valid, secret-redacted `LinearRiskScorePlugin`. */
export function attestationsToRiskScore(
  input: GateAttestationBundle | ReadonlyArray<GateAttestationV2>,
  options?: AttestationsToRiskScoreOptions,
): LinearRiskScorePlugin {
  const bundle = Array.isArray(input) ? undefined : (input as GateAttestationBundle);
  const attestations: ReadonlyArray<GateAttestationV2> = bundle ? bundle.attestations : (input as ReadonlyArray<GateAttestationV2>);
  const failed = attestations.filter((a) => a.verdict === "fail");
  const waived = attestations.filter((a) => a.verdict === "waived");
  const passed = attestations.filter((a) => a.verdict === "pass");
  const mandateVerified = attestations.filter((a) => a.mandate_proof !== undefined);
  const verdict: "pass" | "fail" = options?.verdict ?? (bundle ? bundle.verdict : failed.length > 0 ? "fail" : "pass");

  let effectiveImpact = options?.userImpact;
  if (effectiveImpact === undefined) {
    for (const att of attestations) {
      const imp = att.legacy_receipt?.user_impact;
      if (imp !== undefined && (effectiveImpact === undefined || IMPACT_ORDER[imp] > IMPACT_ORDER[effectiveImpact])) effectiveImpact = imp;
    }
  }

  let sha = options?.sha;
  if (sha === undefined) {
    const firstSha = attestations[0]?.subject_sha;
    if (bundle !== undefined && COMMIT_SHA40_RE.test(bundle.subject_sha)) sha = bundle.subject_sha;
    else if (firstSha !== undefined && COMMIT_SHA40_RE.test(firstSha) && attestations.every((a) => a.subject_sha === firstSha)) sha = firstSha;
  }

  let level: LinearRiskLevel = 1;
  if (verdict === "fail" || failed.length > 0) {
    level = failed.length >= 2 || failed.some((a) => checkRiskLevel(a) === 4) || effectiveImpact === "U3" ? 4 : 3;
  } else if (effectiveImpact === "U3") level = 3;
  else if (effectiveImpact === "U2" || waived.length > 0 || mandateVerified.length > 0) level = 2;

  const ranked = attestations
    .map((att) => ({ att, level: checkRiskLevel(att), order: att.verdict === "fail" ? 0 : att.verdict === "waived" ? 1 : 2 }))
    .sort((a, b) => b.level - a.level || a.order - b.order || a.att.check_id.localeCompare(b.att.check_id));

  const toArea = (entry: (typeof ranked)[number]): LinearRiskArea => {
    const rawDetail =
      entry.att.verdict === "waived" && entry.att.waiver_reason !== undefined
        ? `Waived (${entry.att.waiver_reason}): ${entry.att.evidence.summary}`
        : entry.att.mandate_proof !== undefined
          ? `Mandate verified (${entry.att.mandate_proof.scope}): ${entry.att.evidence.summary}`
          : entry.att.evidence.summary;
    return {
      name: boundLine(entry.att.check_id, MAX_AREA_NAME_LEN),
      level: entry.level,
      explanation: boundLine(rawDetail, MAX_EXPLANATION_LEN),
    };
  };

  let areas: Array<LinearRiskArea> | undefined;
  if (ranked.length > 0 && ranked.length <= MAX_AREAS) {
    areas = ranked.map(toArea);
  } else if (ranked.length > MAX_AREAS) {
    const head = ranked.slice(0, MAX_AREAS - 1).map(toArea);
    const rest = ranked.slice(MAX_AREAS - 1);
    const maxRest = rest.reduce<LinearRiskLevel>((acc, r) => (r.level > acc ? r.level : acc), 1);
    const counts = [
      rest.some((r) => r.att.verdict === "fail") ? `${rest.filter((r) => r.att.verdict === "fail").length} failed` : "",
      rest.some((r) => r.att.verdict === "waived") ? `${rest.filter((r) => r.att.verdict === "waived").length} waived` : "",
      rest.some((r) => r.att.verdict === "pass") ? `${rest.filter((r) => r.att.verdict === "pass").length} passed` : "",
    ].filter(Boolean);
    areas = [...head, { name: `+${rest.length} additional checks`, level: maxRest, explanation: boundLine(`Remaining checks: ${counts.join(", ")}`, MAX_EXPLANATION_LEN) }];
  }

  const explanations: Array<string> = [];
  if (attestations.length === 0) {
    explanations.push(`Gates ${verdict === "pass" ? "passed" : "failed"} (0 checks evaluated)`);
  } else {
    const parts = [`${passed.length} passed`, ...(waived.length > 0 ? [`${waived.length} waived`] : []), ...(failed.length > 0 ? [`${failed.length} failed`] : [])];
    const suffix = effectiveImpact !== undefined ? ` (impact ${effectiveImpact})` : "";
    explanations.push(boundLine(`Gates ${verdict === "pass" && failed.length === 0 ? "passed" : "failed"}: ${parts.join(", ")}${suffix}`, MAX_EXPLANATION_LEN));
  }
  if (mandateVerified.length > 0) explanations.push(boundLine(`Mandate proof verified on ${mandateVerified.length} check(s)`, MAX_EXPLANATION_LEN));
  if (waived.length > 0) explanations.push(boundLine(`Waived: ${waived.map((w) => w.check_id).join(", ")}`, MAX_EXPLANATION_LEN));
  for (const item of ranked) {
    if (item.att.verdict !== "fail" || explanations.length >= MAX_EXPLANATIONS) break;
    explanations.push(boundLine(`Failed ${item.att.check_id}: ${item.att.evidence.summary}`, MAX_EXPLANATION_LEN));
  }

  const candidate: LinearRiskScorePlugin = {
    plugin: "riskScore",
    level,
    ...(sha !== undefined ? { sha } : {}),
    ...(options?.override !== undefined ? { override: options.override } : {}),
    explanations,
    ...(areas !== undefined ? { areas } : {}),
  };
  return validateLinearExtension({ version: LINEAR_EXTENSION_VERSION, plugins: [candidate] }).plugins[0] as LinearRiskScorePlugin;
}
