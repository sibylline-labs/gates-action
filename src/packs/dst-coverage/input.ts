/**
 * Bounded, fail-closed loading of the two `dst-coverage` inputs: the obligations list
 * (`pragma-dst-obligation@1` records, bare or under `obligations[]`) and a `dst-attestation@1` document
 * (bare or under `attestation`).
 */

import { existsSync, readFileSync, statSync } from "node:fs";
import { isAbsolute, relative, resolve } from "node:path";

export const OBLIGATION_SCHEMA = "pragma-dst-obligation@1";
export const ATTESTATION_SCHEMA = "dst-attestation@1";
const MAX_INPUT_BYTES = 1024 * 1024;

export interface Obligation {
  readonly obligationId: string;
  readonly minSeedsCi: number;
}

export interface DstResultFacts {
  readonly obligationId: string;
  readonly status: unknown;
  readonly seedsRun: unknown;
}

export interface Attestation {
  readonly commitSha: string;
  readonly results: ReadonlyArray<DstResultFacts>;
}

export type Loaded<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly reason: string };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

function readJson(cwd: string, path: string): Loaded<unknown> {
  const abs = resolve(cwd, path);
  const rel = relative(cwd, abs);
  if (rel.startsWith("..") || isAbsolute(rel)) return { ok: false, reason: `${path} is outside the repository` };
  if (!existsSync(abs) || !statSync(abs).isFile()) return { ok: false, reason: `${path} does not exist` };
  if (statSync(abs).size > MAX_INPUT_BYTES) return { ok: false, reason: `${path} exceeds the 1 MiB input bound` };
  try {
    return { ok: true, value: JSON.parse(readFileSync(abs, "utf8")) as unknown };
  } catch {
    return { ok: false, reason: `${path} is not valid JSON` };
  }
}

export function loadObligations(cwd: string, path: string): Loaded<ReadonlyArray<Obligation>> {
  const json = readJson(cwd, path);
  if (!json.ok) return json;
  const list = Array.isArray(json.value) ? json.value : isObj(json.value) ? json.value.obligations : undefined;
  if (!Array.isArray(list)) return { ok: false, reason: `${path} has no obligations[] array` };
  const out: Obligation[] = [];
  for (const [i, raw] of list.entries()) {
    if (
      !isObj(raw) ||
      raw.schema !== OBLIGATION_SCHEMA ||
      typeof raw.obligationId !== "string" ||
      !/^[0-9a-f]{64}$/.test(raw.obligationId) ||
      typeof raw.minSeedsCi !== "number" ||
      !Number.isInteger(raw.minSeedsCi) ||
      raw.minSeedsCi < 1
    ) {
      return { ok: false, reason: `${path} obligations[${i}] is not a valid ${OBLIGATION_SCHEMA} record` };
    }
    out.push({ obligationId: raw.obligationId, minSeedsCi: raw.minSeedsCi });
  }
  return { ok: true, value: out };
}

export function loadAttestation(cwd: string, path: string): Loaded<Attestation> {
  const json = readJson(cwd, path);
  if (!json.ok) return json;
  const doc = isObj(json.value) && isObj(json.value.attestation) ? json.value.attestation : json.value;
  if (!isObj(doc) || doc.schema !== ATTESTATION_SCHEMA) {
    return { ok: false, reason: `${path} is not a ${ATTESTATION_SCHEMA} document` };
  }
  if (typeof doc.commitSha !== "string" || !Array.isArray(doc.results)) {
    return { ok: false, reason: `${path} lacks commitSha or results[]` };
  }
  const results: DstResultFacts[] = [];
  for (const [i, r] of doc.results.entries()) {
    if (!isObj(r) || typeof r.obligationId !== "string") {
      return { ok: false, reason: `${path} results[${i}] has no obligationId` };
    }
    results.push({ obligationId: r.obligationId, status: r.status, seedsRun: r.seedsRun });
  }
  return { ok: true, value: { commitSha: doc.commitSha, results } };
}
