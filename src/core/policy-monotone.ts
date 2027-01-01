/**
 * Monotone comparison of two `gates-policy@2` sides: which edits could make the
 * policy require less, or trust more, than before. An edit with no defined
 * order (check config, receipt source, signing keys) is wider, never guessed.
 */

import { canonicalJson } from "./canonical";
import type { CheckPackV1 } from "./check-pack";
import type { GatesPolicyV2, PolicyMandateRequirement, PolicyReceiptRequirement, PolicyRule, PolicyRuleWhen } from "./policy";
import { acceptanceByName, orderAcceptance } from "./policy-attestation";
import { mergeReceiptOptions, type PolicyReceiptsConfig, type ReceiptSharedOptions } from "./receipt-config";
import { classifyVocabulary } from "./vocabulary";

export type MonotoneVerdict = "tighter" | "wider";
type Order = MonotoneVerdict | "same";

export interface PolicyDelta {
  readonly subject: string;
  readonly field: string;
  readonly verdict: MonotoneVerdict;
  readonly detail: string;
}

export type FileState =
  | { readonly kind: "absent" }
  | { readonly kind: "symlink" }
  | { readonly kind: "text"; readonly text: string };

export interface PolicySide {
  readonly policy: GatesPolicyV2;
  /** Loaded packs in registration order: a later pack overrides an earlier check id. */
  readonly packs: ReadonlyArray<CheckPackV1>;
  /** Every vocabulary and signing-key file `governedPaths` names for the compared pair. */
  readonly files: ReadonlyMap<string, FileState>;
}

type Emit = (field: string, order: Order, detail: string) => void;

const same = (a: unknown, b: unknown): boolean => canonicalJson(a ?? null) === canonicalJson(b ?? null);
const minus = (a: ReadonlyArray<string>, b: ReadonlyArray<string>): ReadonlyArray<string> => a.filter((x) => !b.includes(x));

const jwksPaths = (holders: ReadonlyArray<unknown>): ReadonlyArray<string> =>
  holders.flatMap((h) => (h as { readonly jwks_path?: string } | undefined)?.jwks_path ?? []);

/** The signing-key files the checks of these packs name. */
export const packTrustPaths = (packs: ReadonlyArray<CheckPackV1>): ReadonlyArray<string> => [
  ...new Set(jwksPaths(packs.flatMap((pack) => pack.checks))),
];

/** The signing-key files a side trusts, through its receipt defaults, rules, and pack checks. */
export function trustAnchorPaths(policy: GatesPolicyV2, packs: ReadonlyArray<CheckPackV1>): ReadonlyArray<string> {
  const named = jwksPaths([policy.receipts, ...policy.rules.flatMap((rule) => rule.require)]);
  const trust = policy.attestation_trust !== undefined ? [policy.attestation_trust] : [];
  return [...new Set([...named, ...packTrustPaths(packs), ...trust])];
}

export function governedPaths(policy: GatesPolicyV2, packs: ReadonlyArray<CheckPackV1>): ReadonlyArray<string> {
  return [...new Set([...trustAnchorPaths(policy, packs), ...Object.values(policy.surfaces ?? {}).map((s) => s.class_taxonomy)])];
}

/** Order two match conditions: matching more is tighter, and an absent condition matches everything. */
function orderPatterns(base: ReadonlyArray<string> | undefined, head: ReadonlyArray<string> | undefined, globs: boolean): Order {
  if (base === undefined) return head === undefined ? "same" : "wider";
  if (head === undefined) return "tighter";
  if (same(base, head)) return "same";
  const negated = (p: string): boolean => globs && p.startsWith("!");
  if (![...base, ...head].some(negated)) {
    if (minus(base, head).length > 0) return "wider";
    return minus(head, base).length > 0 ? "tighter" : "same";
  }
  // Negations apply in list order, so what base keeps must stay in order and only positive patterns may join it.
  const kept = base.filter((p) => !negated(p) || head.includes(p));
  let next = 0;
  for (const pattern of head) {
    if (pattern === kept[next]) next += 1;
    else if (negated(pattern)) return "wider";
  }
  return next === kept.length ? "tighter" : "wider";
}

function classifyWhen(base: PolicyRuleWhen, head: PolicyRuleWhen, emit: Emit): void {
  for (const field of ["paths", "branches", "labels", "surface"] as const) {
    const b = base[field];
    const h = head[field];
    const removed = minus(b ?? [], h ?? []);
    const added = minus(h ?? [], b ?? []);
    const parts = [...(removed.length > 0 ? [`removed ${removed.join(", ")}`] : []), ...(added.length > 0 ? [`added ${added.join(", ")}`] : [])];
    emit(`when.${field}`, orderPatterns(b, h, field === "paths" || field === "branches"), parts.join("; ") || "reordered or emptied");
  }
  const off = (w: PolicyRuleWhen): boolean => w.always === false;
  emit("when.always", off(base) === off(head) ? "same" : off(head) ? "wider" : "tighter", off(head) ? "rule disabled" : "rule enabled");
}

/** `expected` once set may not move; `loose` / `strict` name the boolean value that weakens / holds the bar. */
const RECEIPT_FIELDS: ReadonlyArray<readonly [keyof ReceiptSharedOptions, "fixed" | "expected" | { readonly loose: boolean }]> = [
  ["issue", "fixed"],
  ["receipt_path", "fixed"],
  ["store_url", "fixed"],
  ["token_env", "fixed"],
  ["jwks_path", "expected"],
  ["expected_org_id", "expected"],
  ["expected_issuer", "expected"],
  ["allow_insecure_http", { loose: true }],
];

function orderField(kind: (typeof RECEIPT_FIELDS)[number][1], base: unknown, head: unknown): Order {
  if (typeof kind === "object") {
    const isLoose = (v: unknown): boolean => v === kind.loose;
    return isLoose(base) === isLoose(head) ? "same" : isLoose(head) ? "wider" : "tighter";
  }
  if (base === head) return "same";
  return kind === "expected" && base === undefined ? "tighter" : "wider";
}

/** Policy-level receipt defaults in the field names a requirement uses. */
const defaultsOf = (r: PolicyReceiptsConfig | undefined): ReceiptSharedOptions => {
  if (r === undefined) return {};
  const { path, ...rest } = r;
  return { ...rest, ...(path !== undefined ? { receipt_path: path } : {}) };
};

function classifyReceipt(base: ReceiptSharedOptions, head: ReceiptSharedOptions, bDef: ReceiptSharedOptions, hDef: ReceiptSharedOptions, emit: Emit): void {
  for (const [field, kind] of RECEIPT_FIELDS) {
    // Unset on both: the defaults decide, and their own rows report any change.
    if (base[field] === undefined && head[field] === undefined) continue;
    const b = base[field] ?? bDef[field];
    const h = head[field] ?? hDef[field];
    // A rule-level source or issue also outranks the workflow's inputs, so setting one is a move even at the default's value.
    const moved = kind === "fixed" && (base[field] === undefined) !== (head[field] === undefined);
    emit(field, moved ? "wider" : orderField(kind, b, h), `${String(b ?? "unset")} -> ${String(h ?? "unset")}`);
  }
  // Only `false` refuses a skip and only `true` demands a human, so an unset value is the loose one.
  const strict = (field: "allow_skipped" | "require_human_grant", holds: boolean): void => {
    const [b, h] = [base[field] === holds, head[field] === holds];
    emit(field, b === h ? "same" : h ? "tighter" : "wider", `${String(base[field] ?? "unset")} -> ${String(head[field] ?? "unset")}`);
  };
  strict("allow_skipped", false);
  strict("require_human_grant", true);
}

function receiptsByGate(rule: PolicyRule): ReadonlyMap<string, PolicyReceiptRequirement> {
  const out = new Map<string, PolicyReceiptRequirement>();
  for (const req of rule.require) {
    if (req.kind !== "receipt") continue;
    const seen = out.get(req.gate);
    out.set(req.gate, seen === undefined ? req : mergeReceiptOptions(seen, req));
  }
  return out;
}

const MANDATE_PINS = ["jwks_path", "expected_org_id", "expected_issuer"] as const;

/** Adding a pin where none applied only narrows who can sign; any other edit has no order. */
function pinsOnlyAdded(base: PolicyMandateRequirement, head: PolicyMandateRequirement | undefined, bDef: ReceiptSharedOptions, hDef: ReceiptSharedOptions): boolean {
  const bare = (req: PolicyMandateRequirement) => ({ ...req, jwks_path: null, expected_org_id: null, expected_issuer: null });
  if (head === undefined || !same(bare(base), bare(head))) return false;
  return MANDATE_PINS.every((pin) => orderField("expected", base[pin] ?? bDef[pin], head[pin] ?? hDef[pin]) !== "wider");
}

const namedChecks = (rule: PolicyRule): ReadonlyArray<string> =>
  rule.require.flatMap((req) => (req.kind === "pack" ? [req.pack] : req.kind === "check" ? [req.check] : []));

function classifyRequire(base: PolicyRule, head: PolicyRule, bDef: ReceiptSharedOptions, hDef: ReceiptSharedOptions, emit: Emit): void {
  const lost = minus(namedChecks(base), namedChecks(head));
  const gained = minus(namedChecks(head), namedChecks(base));
  if (lost.length > 0) emit("require", "wider", `removed ${lost.join(", ")}`);
  if (gained.length > 0) emit("require", "tighter", `added ${gained.join(", ")}`);
  const [accepted, accepts] = [acceptanceByName(base), acceptanceByName(head)];
  for (const [name, before] of accepted) {
    if (accepts.has(name)) emit(`accept_attestation ${name}`, orderAcceptance(before, accepts.get(name)), "accepted attestations changed");
  }

  // One rule runs only its first mandate requirement, so base's list must stay a prefix of head's, apart from added pins.
  const mandates = (rule: PolicyRule) => rule.require.filter((req) => req.kind === "mandate");
  const [bm, hm] = [mandates(base), mandates(head)];
  if (!same(bm, hm)) emit("require.mandate", bm.every((req, i) => pinsOnlyAdded(req, hm[i], bDef, hDef)) ? "tighter" : "wider", "mandate requirements changed");

  const heads = receiptsByGate(head);
  const bases = receiptsByGate(base);
  for (const [gate, b] of bases) {
    const h = heads.get(gate);
    if (h === undefined) emit(`receipt:${gate}`, "wider", "requirement removed");
    else classifyReceipt(b, h, bDef, hDef, (field, order, detail) => emit(`receipt:${gate}.${field}`, order, detail));
  }
  for (const gate of heads.keys()) if (!bases.has(gate)) emit(`receipt:${gate}`, "tighter", "requirement added");
}

/** Matched rules merge per gate, so a new, edited or broadened rule can redirect a requirement another base rule holds. */
function classifyRedirects(rule: PolicyRule, known: PolicyRule | undefined, base: PolicySide, bDef: ReceiptSharedOptions, emit: Emit): void {
  if (same(rule, known)) return;
  for (const [gate, added] of receiptsByGate(rule)) {
    for (const other of base.policy.rules) {
      const held = other.id === rule.id ? undefined : receiptsByGate(other).get(gate);
      if (held === undefined) continue;
      let merged: PolicyReceiptRequirement;
      try {
        merged = mergeReceiptOptions(held, added);
      } catch {
        emit(`receipt:${gate}`, "wider", `conflicts with rule ${other.id}`);
        continue;
      }
      classifyReceipt(held, merged, bDef, bDef, (field, order, detail) => {
        if (order === "wider") emit(`receipt:${gate}.${field}`, order, `redirects rule ${other.id}: ${detail}`);
      });
    }
  }
}

function classifyPacks(base: PolicySide, head: PolicySide, emit: Emit): void {
  const defs = (side: PolicySide) => new Map(side.packs.flatMap((pack) => pack.checks.map((def) => [def.id, def] as const)));
  const [bDefs, hDefs] = [defs(base), defs(head)];
  for (const [id, def] of bDefs) {
    const now = hDefs.get(id);
    if (!same(def, now)) emit(`check ${id}`, "wider", now === undefined ? "removed" : "definition changed");
  }
  const added = [...hDefs.keys()].filter((id) => !bDefs.has(id));
  if (added.length > 0) emit("checks", "tighter", `added ${added.join(", ")}`);
  const members = (side: PolicySide) => new Map(side.packs.map((pack) => [pack.pack, pack.checks.map((def) => def.id)]));
  const hPacks = members(head);
  for (const [name, ids] of members(base)) {
    const lost = minus(ids, hPacks.get(name) ?? []);
    if (lost.length > 0) emit(`pack ${name}`, "wider", `no longer runs ${lost.join(", ")}`);
  }
  const [bc, hc] = [base.policy.config, head.policy.config];
  for (const id of new Set([...Object.keys(bc), ...Object.keys(hc)])) {
    if (same(bc[id], hc[id])) continue;
    emit(`config ${id}`, bDefs.has(id) || bc[id] !== undefined ? "wider" : "tighter", "check config changed");
  }
}

function classifyTrustFile(base: FileState, head: FileState): Order {
  const keys = (state: FileState): ReadonlyArray<string> | undefined => {
    if (state.kind === "absent") return [];
    if (state.kind === "symlink") return undefined;
    try {
      const doc = JSON.parse(state.text) as { readonly keys?: unknown } | null;
      return Array.isArray(doc?.keys) ? doc.keys.map((key) => canonicalJson(key)) : undefined;
    } catch {
      return undefined;
    }
  };
  if (same(base, head)) return "same";
  const [b, h] = [keys(base), keys(head)];
  if (b === undefined || h === undefined || minus(h, b).length > 0) return "wider";
  return minus(b, h).length > 0 ? "tighter" : "same";
}

/** Every changed dimension from `base` to `head`; an empty result means the bar did not move. */
export function classifyPolicy(base: PolicySide, head: PolicySide): ReadonlyArray<PolicyDelta> {
  const rows: Array<PolicyDelta> = [];
  const emitFor = (subject: string): Emit => (field, order, detail) => {
    if (order !== "same") rows.push({ subject, field, verdict: order, detail });
  };
  const [bDef, hDef] = [defaultsOf(base.policy.receipts), defaultsOf(head.policy.receipts)];
  for (const [field, kind] of RECEIPT_FIELDS) {
    emitFor("receipts")(field, orderField(kind, bDef[field], hDef[field]), `${String(bDef[field] ?? "unset")} -> ${String(hDef[field] ?? "unset")}`);
  }
  classifyPacks(base, head, emitFor("packs"));
  const [bt, ht] = [base.policy.attestation_trust, head.policy.attestation_trust];
  emitFor("policy")("attestation_trust", bt === ht ? "same" : ht === undefined ? "tighter" : "wider", `${bt ?? "unset"} -> ${ht ?? "unset"}`);

  const heads = new Map(head.policy.rules.map((rule) => [rule.id, rule]));
  const bases = new Map(base.policy.rules.map((rule) => [rule.id, rule]));
  for (const rule of base.policy.rules) {
    const now = heads.get(rule.id);
    const emit = emitFor(`rule ${rule.id}`);
    if (now === undefined) {
      emit("rule", "wider", "removed");
      continue;
    }
    classifyWhen(rule.when, now.when, emit);
    classifyRequire(rule, now, bDef, hDef, emit);
  }
  for (const rule of head.policy.rules) {
    const emit = emitFor(`rule ${rule.id}`);
    if (!bases.has(rule.id)) emit("rule", "tighter", "added");
    classifyRedirects(rule, bases.get(rule.id), base, bDef, emit);
  }

  const [bs, hs] = [base.policy.surfaces ?? {}, head.policy.surfaces ?? {}];
  for (const tag of new Set([...Object.keys(bs), ...Object.keys(hs)])) {
    const [b, h] = [bs[tag]?.class_taxonomy, hs[tag]?.class_taxonomy];
    emitFor(`surface ${tag}`)("class_taxonomy", b === h ? "same" : b === undefined ? "tighter" : "wider", `${b ?? "unset"} -> ${h ?? "unset"}`);
  }
  const fileOf = (side: PolicySide, path: string): FileState => side.files.get(path) ?? { kind: "absent" };
  for (const path of new Set([...Object.values(bs), ...Object.values(hs)].map((s) => s.class_taxonomy))) {
    const { verdict, detail } = classifyVocabulary(fileOf(base, path), fileOf(head, path));
    emitFor(path)("classes", verdict, detail);
  }
  for (const path of trustAnchorPaths(base.policy, base.packs)) {
    emitFor(path)("keys", classifyTrustFile(fileOf(base, path), fileOf(head, path)), "signing keys changed");
  }
  return rows;
}
