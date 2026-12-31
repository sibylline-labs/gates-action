/**
 * Optional `surfaces:` map of `gates-policy@2`: names the class vocabulary
 * (Markdown taxonomy) behind each `when.surface` tag, so the monotone bar can
 * compare it between the base ref and a pull request.
 */

import { GatesError } from "./errors";

export interface PolicySurface {
  readonly class_taxonomy: string;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const isRepoPath = (v: unknown): v is string =>
  typeof v === "string" && v.length > 0 && !v.startsWith("/") && !v.includes("\\") && !v.split("/").includes("..");

export function validatePolicySurfaces(raw: unknown): Readonly<Record<string, PolicySurface>> {
  if (!isRecord(raw)) throw new GatesError("policy_invalid", "surfaces must be a map of surface tag -> object");
  const out: Record<string, PolicySurface> = {};
  for (const [tag, spec] of Object.entries(raw)) {
    if (!isRecord(spec) || Object.keys(spec).some((key) => key !== "class_taxonomy") || !isRepoPath(spec.class_taxonomy)) {
      throw new GatesError("policy_invalid", `surfaces["${tag}"] must hold only class_taxonomy, a path inside the repository`);
    }
    out[tag] = { class_taxonomy: spec.class_taxonomy };
  }
  return out;
}
