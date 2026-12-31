/**
 * `gates-policy@2` (`gates.yaml`) schema, parser, validator, and deterministic
 * rule evaluator.
 */

import { parseDocument } from "yaml";
import { canonicalJson, sha256Hex } from "./canonical";
import { CHECK_ID_RE, type CheckPackV1 } from "./check-pack";
import { GatesError } from "./errors";
import { mergeAcceptance, TIER1_SURFACES, type AcceptAttestation } from "./policy-attestation";
import { parseRequirement, type PolicyMandateRequirement, type PolicyReceiptRequirement, type PolicyRequirement } from "./policy-requirements";
import { matchesGlobList } from "./glob";
import { validatePolicySurfaces, type PolicySurface } from "./policy-surfaces";
import { mergeReceiptOptions, validatePolicyReceiptsConfig, type PolicyReceiptsConfig } from "./receipt-config";

export type { PolicyMandateRequirement, PolicyReceiptRequirement, PolicyRequirement };

export const GATES_POLICY_SCHEMA = "gates-policy@2" as const;
export const POLICY_MAX_BYTES = 256 * 1024;

export interface PolicyRuleWhen {
  readonly paths?: ReadonlyArray<string>;
  readonly labels?: ReadonlyArray<string>;
  readonly surface?: ReadonlyArray<string>;
  readonly branches?: ReadonlyArray<string>;
  readonly always?: boolean;
}

export interface PolicyRule {
  readonly id: string;
  readonly when: PolicyRuleWhen;
  readonly require: ReadonlyArray<PolicyRequirement>;
}

export interface GatesPolicyV2 {
  readonly schema: typeof GATES_POLICY_SCHEMA;
  readonly packs: ReadonlyArray<string>;
  readonly config: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
  readonly receipts?: PolicyReceiptsConfig;
  /** A trust file naming the signers whose records may skip a check. */
  readonly attestation_trust?: string;
  readonly surfaces?: Readonly<Record<string, PolicySurface>>;
  readonly rules: ReadonlyArray<PolicyRule>;
}

export interface PolicyEvalContext {
  readonly changedFiles: ReadonlyArray<string>;
  readonly labels: ReadonlyArray<string>;
  readonly surfaces: ReadonlyArray<string>;
  readonly branch?: string;
}

export interface ResolvedCheckRequirement {
  readonly check_id: string;
  readonly pack: string;
  readonly rule_ids: ReadonlyArray<string>;
  readonly mandate?: PolicyMandateRequirement;
  readonly receipt?: PolicyReceiptRequirement;
  /** Set only when every requirement naming this check accepts attestations. */
  readonly accept_attestation?: AcceptAttestation;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const RULE_ID_RE = /^[a-z0-9]+(?:[-_.][a-z0-9]+)*$/;

function readStringArray(raw: unknown, ctx: string): ReadonlyArray<string> {
  if (!Array.isArray(raw) || raw.some((x) => typeof x !== "string" || x.length === 0)) {
    throw new GatesError("policy_invalid", `${ctx} must be an array of non-empty strings`);
  }
  return raw as ReadonlyArray<string>;
}

function parseWhen(raw: unknown, ctx: string): PolicyRuleWhen {
  if (raw === undefined) return { always: true };
  if (!isRecord(raw)) throw new GatesError("policy_invalid", `${ctx}.when must be an object`);
  const allowed = new Set(["paths", "labels", "surface", "branches", "always"]);
  for (const key of Object.keys(raw)) {
    if (!allowed.has(key)) {
      throw new GatesError("policy_invalid", `${ctx}.when has unknown field "${key}"`);
    }
  }
  if (raw.always !== undefined && typeof raw.always !== "boolean") {
    throw new GatesError("policy_invalid", `${ctx}.when.always must be a boolean`);
  }
  return {
    ...(raw.paths !== undefined ? { paths: readStringArray(raw.paths, `${ctx}.when.paths`) } : {}),
    ...(raw.labels !== undefined ? { labels: readStringArray(raw.labels, `${ctx}.when.labels`) } : {}),
    ...(raw.surface !== undefined ? { surface: readStringArray(raw.surface, `${ctx}.when.surface`) } : {}),
    ...(raw.branches !== undefined ? { branches: readStringArray(raw.branches, `${ctx}.when.branches`) } : {}),
    ...(raw.always !== undefined ? { always: raw.always } : {}),
  };
}

export function validateGatesPolicy(raw: unknown): GatesPolicyV2 {
  if (!isRecord(raw)) throw new GatesError("policy_invalid", "Policy root must be an object");
  if (raw.schema !== GATES_POLICY_SCHEMA) {
    throw new GatesError("policy_invalid", `Expected schema "${GATES_POLICY_SCHEMA}"`);
  }
  const packs = raw.packs === undefined ? [] : readStringArray(raw.packs, "packs");
  const config: Record<string, Readonly<Record<string, unknown>>> = {};
  if (raw.config !== undefined) {
    if (!isRecord(raw.config)) throw new GatesError("policy_invalid", "config must be a map of check_id -> object");
    for (const [k, v] of Object.entries(raw.config)) {
      if (!CHECK_ID_RE.test(k) || !isRecord(v)) {
        throw new GatesError("policy_invalid", `config["${k}"] must key a valid check id to an object`);
      }
      config[k] = v;
    }
  }
  const receipts = raw.receipts !== undefined ? validatePolicyReceiptsConfig(raw.receipts) : undefined;
  const surfaces = raw.surfaces !== undefined ? validatePolicySurfaces(raw.surfaces) : undefined;
  const trust = raw.attestation_trust;
  if (trust !== undefined && (typeof trust !== "string" || trust.length === 0)) {
    throw new GatesError("policy_invalid", "attestation_trust must be a file path");
  }
  if (!Array.isArray(raw.rules) || raw.rules.length === 0) {
    throw new GatesError("policy_invalid", "rules must be a non-empty array");
  }
  const seenIds = new Set<string>();
  const rules: Array<PolicyRule> = raw.rules.map((item, idx) => {
    const ctx = `rules[${idx}]`;
    if (!isRecord(item)) throw new GatesError("policy_invalid", `${ctx} must be an object`);
    if (typeof item.id !== "string" || !RULE_ID_RE.test(item.id)) {
      throw new GatesError("policy_invalid", `${ctx}.id must be a non-empty kebab-case identifier`);
    }
    if (seenIds.has(item.id)) {
      throw new GatesError("policy_invalid", `Duplicate rule id "${item.id}"`);
    }
    seenIds.add(item.id);
    const when = parseWhen(item.when, ctx);
    if (!Array.isArray(item.require) || item.require.length === 0) {
      throw new GatesError("policy_invalid", `${ctx}.require must be a non-empty array`);
    }
    const require = item.require.map((req, rIdx) => parseRequirement(req, `${ctx}.require[${rIdx}]`));
    const tier1 = when.surface?.find((tag) => TIER1_SURFACES.includes(tag));
    if (tier1 !== undefined && require.some((r) => (r.kind === "pack" || r.kind === "check") && r.accept_attestation?.min_tier === "tier-c")) {
      throw new GatesError("policy_invalid", `${ctx} covers the ${tier1} surface, which never accepts tier-c`);
    }
    return { id: item.id, when, require };
  });
  return { schema: GATES_POLICY_SCHEMA, packs, config, ...(receipts !== undefined ? { receipts } : {}), ...(trust !== undefined ? { attestation_trust: trust } : {}), ...(surfaces !== undefined ? { surfaces } : {}), rules };
}

export function parseGatesPolicyYaml(source: string): GatesPolicyV2 {
  if (new TextEncoder().encode(source).byteLength > POLICY_MAX_BYTES) {
    throw new GatesError("policy_too_large", `Policy exceeds ${POLICY_MAX_BYTES}-byte maximum`);
  }
  const doc = parseDocument(source, { strict: true, uniqueKeys: true });
  if (doc.errors.length > 0) {
    throw new GatesError("policy_invalid", `YAML parse error: ${doc.errors[0]!.code}`);
  }
  return validateGatesPolicy(doc.toJS({ maxAliasCount: 25 }) as unknown);
}

export async function policySha256(policy: GatesPolicyV2): Promise<string> {
  return sha256Hex(canonicalJson(policy));
}

function ruleMatches(when: PolicyRuleWhen, ctx: PolicyEvalContext): boolean {
  if (when.always === false) return false;
  if (when.paths !== undefined) {
    if (!ctx.changedFiles.some((file) => matchesGlobList(when.paths!, file))) return false;
  }
  if (when.labels !== undefined) {
    const labelSet = new Set(ctx.labels);
    if (!when.labels.some((l) => labelSet.has(l))) return false;
  }
  if (when.surface !== undefined) {
    const surfSet = new Set(ctx.surfaces);
    if (!when.surface.some((s) => surfSet.has(s))) return false;
  }
  if (when.branches !== undefined) {
    if (ctx.branch === undefined || !matchesGlobList(when.branches, ctx.branch)) return false;
  }
  return true;
}

/**
 * Deterministically resolve all required checks across matched rules.
 * Fails closed (`unknown_pack` / `unknown_check`) when a matched rule names an unloaded target.
 */
export function evaluatePolicyRules(
  policy: GatesPolicyV2,
  packs: ReadonlyMap<string, CheckPackV1>,
  ctx: PolicyEvalContext,
): ReadonlyArray<ResolvedCheckRequirement> {
  const checkToPack = new Map<string, string>();
  for (const pack of packs.values()) {
    for (const check of pack.checks) {
      checkToPack.set(check.id, pack.pack);
    }
  }

  const acc = new Map<string, { pack: string; rules: Set<string>; mandate?: PolicyMandateRequirement; receipt?: PolicyReceiptRequirement; accept?: AcceptAttestation }>();
  const add = (checkId: string, pack: string, ruleId: string, mandate?: PolicyMandateRequirement, receipt?: PolicyReceiptRequirement, accept?: AcceptAttestation): void => {
    const existing = acc.get(checkId);
    if (existing !== undefined) {
      existing.rules.add(ruleId);
      const merged = mergeAcceptance(existing.accept, accept);
      if (merged === undefined) delete existing.accept;
      else existing.accept = merged;
      if (receipt !== undefined) {
        existing.receipt = existing.receipt !== undefined ? mergeReceiptOptions(existing.receipt, receipt) : receipt;
      }
    } else {
      acc.set(checkId, { pack, rules: new Set([ruleId]), ...(mandate !== undefined ? { mandate } : {}), ...(receipt !== undefined ? { receipt } : {}), ...(accept !== undefined ? { accept } : {}) });
    }
  };

  for (const rule of policy.rules) {
    if (!ruleMatches(rule.when, ctx)) continue;
    for (const req of rule.require) {
      if (req.kind === "pack") {
        const pack = packs.get(req.pack);
        if (pack === undefined) throw new GatesError("unknown_pack", `Policy rule "${rule.id}" requires unknown pack "${req.pack}"`);
        for (const check of pack.checks) add(check.id, pack.pack, rule.id, undefined, undefined, req.accept_attestation);
      } else if (req.kind === "check") {
        const ownerPack = checkToPack.get(req.check);
        if (ownerPack === undefined) throw new GatesError("unknown_check", `Policy rule "${rule.id}" requires unknown check "${req.check}"`);
        add(req.check, ownerPack, rule.id, undefined, undefined, req.accept_attestation);
      } else if (req.kind === "receipt") {
        add(`receipt/${req.gate}`, "policy-receipt@2", rule.id, undefined, req);
      } else {
        add(`mandate/${rule.id}`, "policy-mandate@2", rule.id, req);
      }
    }
  }

  return [...acc.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([check_id, entry]) => ({
      check_id,
      pack: entry.pack,
      rule_ids: [...entry.rules].sort(),
      ...(entry.mandate !== undefined ? { mandate: entry.mandate } : {}),
      ...(entry.receipt !== undefined ? { receipt: entry.receipt } : {}),
      ...(entry.accept !== undefined ? { accept_attestation: entry.accept } : {}),
    }));
}
