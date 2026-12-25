/**
 * Reads a signing-key (JWKS) file for verification. When a run has a base ref,
 * its copy decides, so a change cannot add the key that signs its own approval.
 */

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { CheckRunContext } from "./types";

export type TrustFile = { readonly ok: true; readonly data: unknown } | { readonly ok: false; readonly error: string };

export function readTrustFile(path: string, ctx: CheckRunContext): TrustFile {
  const abs = resolve(ctx.cwd, path);
  const pinned = ctx.trustFiles?.get(path);
  const text = pinned !== undefined ? pinned : existsSync(abs) ? readFileSync(abs, "utf8") : null;
  if (text === null) return { ok: false, error: `JWKS file not found: ${abs}${pinned === null ? " at the base ref" : ""}` };
  try {
    return { ok: true, data: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, error: `Invalid JWKS JSON: ${abs}` };
  }
}
