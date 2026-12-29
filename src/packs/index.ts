/**
 * Built-in check pack registry and YAML/JSON pack loader (`check-pack@1`).
 */

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseCheckPackYaml, type CheckPackV1 } from "../core/check-pack";
import { GatesError } from "../core/errors";
import type { CheckExecutionResult, CheckRunContext } from "../runner/types";
import { DST_COVERAGE_PACK, DST_COVERAGE_PACK_ID, runDstCoverageHandler } from "./dst-coverage/index";
import {
  LAUNCH_READINESS_PACK,
  LAUNCH_READINESS_PACK_ID,
  runLaunchReadinessHandler,
} from "./launch-readiness/index";
import {
  SECURITY_SURFACE_PACK,
  SECURITY_SURFACE_PACK_ID,
  runSecuritySurfaceHandler,
} from "./security-surface/index";

const BUILTIN_PACKS: ReadonlyMap<string, CheckPackV1> = new Map([
  [LAUNCH_READINESS_PACK_ID, LAUNCH_READINESS_PACK],
  [SECURITY_SURFACE_PACK_ID, SECURITY_SURFACE_PACK],
  [DST_COVERAGE_PACK_ID, DST_COVERAGE_PACK],
]);

export function listBuiltinPacks(): ReadonlyArray<CheckPackV1> {
  return [...BUILTIN_PACKS.values()];
}

export function getBuiltinPack(ref: string): CheckPackV1 | undefined {
  return BUILTIN_PACKS.get(ref);
}

/**
 * Resolve a pack reference either from the built-in registry (`launch-readiness@1`)
 * or from a local YAML/JSON `check-pack@1` file relative to `cwd`.
 */
export function loadCheckPack(ref: string, cwd: string): CheckPackV1 {
  const builtin = BUILTIN_PACKS.get(ref);
  if (builtin !== undefined) return builtin;

  const filePath = resolve(cwd, ref);
  if (!existsSync(filePath)) {
    throw new GatesError("unknown_pack", `Check pack "${ref}" not found in built-in registry or at ${filePath}`);
  }
  const source = readFileSync(filePath, "utf8");
  return parseCheckPackYaml(source);
}

export async function runBuiltinCheck(
  handler: string,
  config: Readonly<Record<string, unknown>>,
  ctx: CheckRunContext,
): Promise<CheckExecutionResult> {
  if (handler.startsWith("launch-readiness/")) {
    return runLaunchReadinessHandler(handler, config, ctx);
  }
  if (handler.startsWith("security-surface/")) {
    return runSecuritySurfaceHandler(handler, config, ctx);
  }
  if (handler.startsWith("dst-coverage/")) {
    return runDstCoverageHandler(handler, config, ctx);
  }
  throw new GatesError("unknown_check", `Unknown built-in check handler "${handler}"`);
}
