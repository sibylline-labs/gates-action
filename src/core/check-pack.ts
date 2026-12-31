/**
 * `check-pack@1` schema, strict YAML/JSON parser, and validator.
 *
 * Supports five declarative check kinds (`shell`, `ast-grep`, `http-probe`,
 * `mandate-verify`, `receipt-verify`) plus built-in pack checks (`builtin`).
 */

import { parseDocument } from "yaml";
import { SIGNING_ENV_RE, validateCheckInputs, type CheckInputs } from "./check-inputs";
import { GatesError } from "./errors";
import { GATE_NAME_RE, validateReceiptOptions, type ReceiptSharedOptions } from "./receipt-config";

export const CHECK_PACK_SCHEMA = "check-pack@1" as const;
export const PACK_MAX_BYTES = 256 * 1024;
export const PACK_REF_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*@[1-9][0-9]*$/;
export const CHECK_ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)+$/;

export interface BaseCheckDefinition {
  readonly id: string;
  readonly description?: string;
  readonly timeout_ms?: number;
}

export interface ShellCheckDefinition extends BaseCheckDefinition {
  readonly kind: "shell";
  readonly command?: ReadonlyArray<string>;
  readonly run?: string;
  readonly cwd?: string;
  readonly env_allowlist?: ReadonlyArray<string>;
  readonly inputs?: CheckInputs;
}

export interface AstGrepCheckDefinition extends BaseCheckDefinition {
  readonly kind: "ast-grep";
  readonly config?: string;
  readonly rule?: string;
  readonly inline_rules?: string;
  readonly paths?: ReadonlyArray<string>;
  readonly filter?: string;
}

export interface HttpProbeCheckDefinition extends BaseCheckDefinition {
  readonly kind: "http-probe";
  readonly url: string;
  readonly method?: "GET" | "HEAD" | "POST";
  readonly headers?: Readonly<Record<string, string>>;
  readonly expect_status?: ReadonlyArray<number>;
  readonly expect_body_contains?: ReadonlyArray<string>;
  readonly forbid_body_contains?: ReadonlyArray<string>;
  readonly allow_insecure_http?: boolean;
}

export interface MandateVerifyCheckDefinition extends BaseCheckDefinition {
  readonly kind: "mandate-verify";
  readonly proof_path?: string;
  readonly proof_env?: string;
  readonly jwks_path?: string;
  readonly required_scope?: string;
  readonly expected_rp_id?: string;
  readonly expected_origin?: string;
  readonly expected_org_id?: string;
  readonly expected_issuer?: string;
}

export interface ReceiptVerifyCheckDefinition extends BaseCheckDefinition, ReceiptSharedOptions {
  readonly kind: "receipt-verify";
  readonly gate: string;
}

export interface BuiltinCheckDefinition extends BaseCheckDefinition {
  readonly kind: "builtin";
  readonly handler: string;
  readonly defaults?: Readonly<Record<string, unknown>>;
}

export type CheckDefinition =
  | ShellCheckDefinition
  | AstGrepCheckDefinition
  | HttpProbeCheckDefinition
  | MandateVerifyCheckDefinition
  | ReceiptVerifyCheckDefinition
  | BuiltinCheckDefinition;

export interface CheckPackV1 {
  readonly schema: typeof CHECK_PACK_SCHEMA;
  readonly pack: string;
  readonly description?: string;
  readonly checks: ReadonlyArray<CheckDefinition>;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function optString(obj: Record<string, unknown>, key: string, ctx: string): string | undefined {
  const v = obj[key];
  if (v === undefined) return undefined;
  if (typeof v !== "string" || v.length === 0) {
    throw new GatesError("pack_invalid", `${ctx}.${key} must be a non-empty string`);
  }
  return v;
}

function optStringArray(obj: Record<string, unknown>, key: string, ctx: string): ReadonlyArray<string> | undefined {
  const v = obj[key];
  if (v === undefined) return undefined;
  if (!Array.isArray(v) || v.some((x) => typeof x !== "string" || x.length === 0)) {
    throw new GatesError("pack_invalid", `${ctx}.${key} must be an array of non-empty strings`);
  }
  return v as ReadonlyArray<string>;
}

function optPositiveInt(obj: Record<string, unknown>, key: string, ctx: string): number | undefined {
  const v = obj[key];
  if (v === undefined) return undefined;
  if (typeof v !== "number" || !Number.isInteger(v) || v <= 0 || v > 600_000) {
    throw new GatesError("pack_invalid", `${ctx}.${key} must be an integer between 1 and 600000`);
  }
  return v;
}

function optStringRecord(obj: Record<string, unknown>, key: string, ctx: string): Readonly<Record<string, string>> | undefined {
  const v = obj[key];
  if (v === undefined) return undefined;
  if (!isRecord(v)) throw new GatesError("pack_invalid", `${ctx}.${key} must be a string map`);
  const out: Record<string, string> = {};
  for (const [k, val] of Object.entries(v)) {
    if (typeof val !== "string") throw new GatesError("pack_invalid", `${ctx}.${key}.${k} must be a string`);
    out[k] = val;
  }
  return out;
}

function validateCheck(raw: unknown, idx: number): CheckDefinition {
  const ctx = `checks[${idx}]`;
  if (!isRecord(raw)) throw new GatesError("pack_invalid", `${ctx} must be an object`);
  const id = optString(raw, "id", ctx);
  if (id === undefined || !CHECK_ID_RE.test(id)) {
    throw new GatesError("pack_invalid", `${ctx}.id must match "<pack>/<check>" kebab-case`);
  }
  const description = optString(raw, "description", ctx);
  const timeout_ms = optPositiveInt(raw, "timeout_ms", ctx);
  const base: BaseCheckDefinition = {
    id,
    ...(description !== undefined ? { description } : {}),
    ...(timeout_ms !== undefined ? { timeout_ms } : {}),
  };

  if (raw.inputs !== undefined && raw.kind !== "shell") throw new GatesError("pack_invalid", `${ctx}.inputs is only for shell checks`);
  switch (raw.kind) {
    case "shell": {
      const command = optStringArray(raw, "command", ctx);
      const run = optString(raw, "run", ctx);
      if ((command === undefined) === (run === undefined)) {
        throw new GatesError("pack_invalid", `${ctx} (shell) must specify exactly one of command or run`);
      }
      const cwd = optString(raw, "cwd", ctx);
      const env_allowlist = optStringArray(raw, "env_allowlist", ctx);
      if (raw.inputs !== undefined && env_allowlist?.some((name) => SIGNING_ENV_RE.test(name))) throw new GatesError("pack_invalid", `${ctx}.env_allowlist must not pass the signing token to the check`);
      return {
        ...base,
        kind: "shell",
        ...(command !== undefined ? { command } : {}),
        ...(run !== undefined ? { run } : {}),
        ...(cwd !== undefined ? { cwd } : {}),
        ...(env_allowlist !== undefined ? { env_allowlist } : {}),
        ...(raw.inputs !== undefined ? { inputs: validateCheckInputs(raw.inputs, `${ctx}.inputs`) } : {}),
      };
    }
    case "ast-grep": {
      const config = optString(raw, "config", ctx);
      const rule = optString(raw, "rule", ctx);
      const inline_rules = optString(raw, "inline_rules", ctx);
      const modes = [config, rule, inline_rules].filter((x) => x !== undefined).length;
      if (modes !== 1) {
        throw new GatesError("pack_invalid", `${ctx} (ast-grep) must specify exactly one of config, rule, or inline_rules`);
      }
      const paths = optStringArray(raw, "paths", ctx);
      const filter = optString(raw, "filter", ctx);
      return {
        ...base,
        kind: "ast-grep",
        ...(config !== undefined ? { config } : {}),
        ...(rule !== undefined ? { rule } : {}),
        ...(inline_rules !== undefined ? { inline_rules } : {}),
        ...(paths !== undefined ? { paths } : {}),
        ...(filter !== undefined ? { filter } : {}),
      };
    }
    case "http-probe": {
      const url = optString(raw, "url", ctx);
      if (url === undefined) throw new GatesError("pack_invalid", `${ctx} (http-probe) requires url`);
      const methodRaw = optString(raw, "method", ctx);
      if (methodRaw !== undefined && methodRaw !== "GET" && methodRaw !== "HEAD" && methodRaw !== "POST") {
        throw new GatesError("pack_invalid", `${ctx}.method must be GET, HEAD, or POST`);
      }
      const statusRaw = raw.expect_status;
      let expect_status: ReadonlyArray<number> | undefined;
      if (statusRaw !== undefined) {
        if (!Array.isArray(statusRaw) || statusRaw.length === 0 || statusRaw.some((n) => typeof n !== "number" || !Number.isInteger(n) || n < 100 || n > 599)) {
          throw new GatesError("pack_invalid", `${ctx}.expect_status must be a non-empty array of HTTP status codes`);
        }
        expect_status = statusRaw as ReadonlyArray<number>;
      }
      const headers = optStringRecord(raw, "headers", ctx);
      const expect_body_contains = optStringArray(raw, "expect_body_contains", ctx);
      const forbid_body_contains = optStringArray(raw, "forbid_body_contains", ctx);
      const allow_insecure_http = raw.allow_insecure_http === true ? true : raw.allow_insecure_http === undefined || raw.allow_insecure_http === false ? false : (() => { throw new GatesError("pack_invalid", `${ctx}.allow_insecure_http must be a boolean`); })();
      return {
        ...base,
        kind: "http-probe",
        url,
        ...(methodRaw !== undefined ? { method: methodRaw } : {}),
        ...(headers !== undefined ? { headers } : {}),
        ...(expect_status !== undefined ? { expect_status } : {}),
        ...(expect_body_contains !== undefined ? { expect_body_contains } : {}),
        ...(forbid_body_contains !== undefined ? { forbid_body_contains } : {}),
        ...(allow_insecure_http ? { allow_insecure_http: true } : {}),
      };
    }
    case "mandate-verify": {
      const proof_path = optString(raw, "proof_path", ctx);
      const proof_env = optString(raw, "proof_env", ctx);
      const jwks_path = optString(raw, "jwks_path", ctx);
      const required_scope = optString(raw, "required_scope", ctx);
      const expected_rp_id = optString(raw, "expected_rp_id", ctx);
      const expected_origin = optString(raw, "expected_origin", ctx);
      const expected_org_id = optString(raw, "expected_org_id", ctx);
      const expected_issuer = optString(raw, "expected_issuer", ctx);
      return {
        ...base,
        kind: "mandate-verify",
        ...(proof_path !== undefined ? { proof_path } : {}),
        ...(proof_env !== undefined ? { proof_env } : {}),
        ...(jwks_path !== undefined ? { jwks_path } : {}),
        ...(required_scope !== undefined ? { required_scope } : {}),
        ...(expected_rp_id !== undefined ? { expected_rp_id } : {}),
        ...(expected_origin !== undefined ? { expected_origin } : {}),
        ...(expected_org_id !== undefined ? { expected_org_id } : {}),
        ...(expected_issuer !== undefined ? { expected_issuer } : {}),
      };
    }
    case "receipt-verify": {
      const gate = optString(raw, "gate", ctx);
      if (gate === undefined || !GATE_NAME_RE.test(gate)) {
        throw new GatesError("pack_invalid", `${ctx} (receipt-verify) requires a kebab-case gate slug`);
      }
      const opts = validateReceiptOptions(raw, ctx, "pack_invalid", ["id", "kind", "gate", "description", "timeout_ms"]);
      return { ...base, kind: "receipt-verify", gate, ...opts };
    }
    case "builtin": {
      const handler = optString(raw, "handler", ctx);
      if (handler === undefined) throw new GatesError("pack_invalid", `${ctx} (builtin) requires handler`);
      const defaults = raw.defaults !== undefined && isRecord(raw.defaults) ? raw.defaults : undefined;
      return { ...base, kind: "builtin", handler, ...(defaults !== undefined ? { defaults } : {}) };
    }
    default:
      throw new GatesError("pack_invalid", `${ctx}.kind must be shell, ast-grep, http-probe, mandate-verify, receipt-verify, or builtin`);
  }
}

export function validateCheckPack(raw: unknown): CheckPackV1 {
  if (!isRecord(raw)) throw new GatesError("pack_invalid", "Check pack root must be an object");
  if (raw.schema !== CHECK_PACK_SCHEMA) {
    throw new GatesError("pack_invalid", `Expected schema "${CHECK_PACK_SCHEMA}"`);
  }
  const pack = optString(raw, "pack", "pack");
  if (pack === undefined || !PACK_REF_RE.test(pack)) {
    throw new GatesError("pack_invalid", "pack name must match <kebab-name>@<major>");
  }
  if (!Array.isArray(raw.checks) || raw.checks.length === 0) {
    throw new GatesError("pack_invalid", "checks must be a non-empty array");
  }
  const seen = new Set<string>();
  const checks = raw.checks.map((item, idx) => {
    const check = validateCheck(item, idx);
    if (seen.has(check.id)) {
      throw new GatesError("pack_invalid", `Duplicate check id "${check.id}" in pack ${pack}`);
    }
    seen.add(check.id);
    return check;
  });
  const description = optString(raw, "description", "pack");
  return { schema: CHECK_PACK_SCHEMA, pack, ...(description !== undefined ? { description } : {}), checks };
}

export function parseCheckPackYaml(source: string): CheckPackV1 {
  if (new TextEncoder().encode(source).byteLength > PACK_MAX_BYTES) {
    throw new GatesError("pack_too_large", `Check pack exceeds ${PACK_MAX_BYTES}-byte maximum`);
  }
  const doc = parseDocument(source, { strict: true, uniqueKeys: true });
  if (doc.errors.length > 0) {
    throw new GatesError("pack_invalid", `YAML parse error: ${doc.errors[0]!.code}`);
  }
  return validateCheckPack(doc.toJS({ maxAliasCount: 25 }) as unknown);
}
