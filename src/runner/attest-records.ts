/** Reads signed records from a file or a directory. Nothing here is trusted: it is only collected. */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { GATE_ATTESTATION_BUNDLE_V3_SCHEMA } from "../core/attestation-v3";

const MAX_FILES = 500;
const MAX_FILE_BYTES = 16 * 1024 * 1024;
const MAX_RECORDS = 5_000;
const MAX_DEPTH = 4;

export interface LoadedRecords {
  readonly records: ReadonlyArray<unknown>;
  /** What could not be read. The checks it might have covered run instead. */
  readonly warnings: ReadonlyArray<string>;
}

export function loadAttestationRecords(path: string): LoadedRecords {
  const records: Array<unknown> = [];
  const warnings: Array<string> = [];
  let files = 0;
  const visit = (at: string, depth: number): void => {
    try {
      const stat = statSync(at);
      if (stat.isDirectory()) {
        if (depth < MAX_DEPTH) for (const name of readdirSync(at).sort()) visit(join(at, name), depth + 1);
        return;
      }
      if (depth > 0 && !at.endsWith(".json")) return;
      if (!stat.isFile() || stat.size > MAX_FILE_BYTES || (files += 1) > MAX_FILES) {
        warnings.push(`attestations: skipped ${JSON.stringify(at)} (not a file, or over the size or count limit)`);
        return;
      }
      const doc = JSON.parse(readFileSync(at, "utf8")) as { schema?: unknown; attestations?: unknown } | null;
      const bundle = doc?.schema === GATE_ATTESTATION_BUNDLE_V3_SCHEMA && Array.isArray(doc.attestations);
      for (const record of bundle ? (doc.attestations as ReadonlyArray<unknown>) : [doc]) {
        if (records.length < MAX_RECORDS) records.push(record);
      }
    } catch {
      warnings.push(`attestations: could not read ${JSON.stringify(at)}`);
    }
  };
  visit(path, 0);
  return { records, warnings };
}
