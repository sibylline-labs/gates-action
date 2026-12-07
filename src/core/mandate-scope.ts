/**
 * Mandate Spec v1 scope parsing and monotonic narrowing containment check.
 */

const TPM_VERSIONS: Readonly<Record<number, ReadonlyArray<string>>> = {
  1: ["gate:skip", "work:admin"],
  2: ["gate:skip", "work:admin", "gate:waive_evidence"],
  3: ["gate:skip", "work:admin", "gate:waive_evidence", "gate:lower_impact"],
};

export const DIRECT_ROOT_ONLY_VERBS = new Set([
  "signer:grant",
  "registry:widen",
  "org:configure",
  "secret:read",
]);

export interface ParsedMandateScope {
  readonly verb: string;
  readonly roleVersion: number | null;
  readonly params: ReadonlyMap<string, string>;
}

export function parseMandateScope(raw: unknown): ParsedMandateScope | null {
  if (typeof raw !== "string" || !raw.startsWith("mandate:")) return null;
  const qIdx = raw.indexOf("?");
  const head = qIdx === -1 ? raw.slice("mandate:".length) : raw.slice("mandate:".length, qIdx);
  const query = qIdx === -1 ? "" : raw.slice(qIdx + 1);
  const colon = head.indexOf(":");
  if (colon <= 0 || colon === head.length - 1) return null;
  const domain = head.slice(0, colon);
  const actionPart = head.slice(colon + 1);
  const at = actionPart.indexOf("@");
  const action = at === -1 ? actionPart : actionPart.slice(0, at);
  const roleVersion = at === -1 ? null : Number(actionPart.slice(at + 1));
  if (roleVersion !== null && (!Number.isInteger(roleVersion) || roleVersion <= 0)) return null;
  const params = new Map<string, string>();
  if (query.length > 0) {
    for (const pair of query.split("&")) {
      const eq = pair.indexOf("=");
      if (eq <= 0) return null;
      const k = pair.slice(0, eq);
      const v = pair.slice(eq + 1);
      if (params.has(k) || v.length === 0) return null;
      params.set(k, v);
    }
  }
  return { verb: `${domain}:${action}`, roleVersion, params };
}

function refContains(parentRef: string | undefined, childRef: string | undefined): boolean {
  if (parentRef === undefined || childRef === undefined) return false;
  return childRef === parentRef || childRef.startsWith(`${parentRef}/`) || childRef.startsWith(`${parentRef}#`);
}

export function mandateScopeCovers(parentRaw: string, childRaw: string): boolean {
  const parent = parseMandateScope(parentRaw);
  const child = parseMandateScope(childRaw);
  if (parent === null || child === null) return false;
  if (parent.verb === "role:tpm" && parent.roleVersion !== null) {
    const allowed = TPM_VERSIONS[parent.roleVersion];
    if (allowed === undefined) return false;
    if (!refContains(parent.params.get("work_ref"), child.params.get("work_ref"))) return false;
    if (child.verb === "role:tpm" && child.roleVersion !== null) {
      return child.roleVersion <= parent.roleVersion;
    }
    return allowed.includes(child.verb);
  }
  if (parent.verb !== child.verb) return false;
  for (const [k, pv] of parent.params) {
    const cv = child.params.get(k);
    if (cv === undefined) return false;
    if (k === "work_ref" || k === "ref" || k === "path" || k === "target" || k === "repo") {
      if (!refContains(pv, cv)) return false;
    } else if (k === "ops") {
      const levels = ["read", "write"];
      if (levels.indexOf(cv) === -1 || levels.indexOf(pv) === -1 || levels.indexOf(cv) > levels.indexOf(pv)) {
        return false;
      }
    } else if (k === "methods" || k === "skill") {
      const allowed = new Set(pv.split(","));
      if (!cv.split(",").every((x) => allowed.has(x))) return false;
    } else if (cv !== pv) {
      return false;
    }
  }
  return true;
}

export function findCoveringMandateScope(parentScopes: ReadonlyArray<string>, requiredScope: string): string | null {
  let best: string | null = null;
  for (const scope of parentScopes) {
    if (mandateScopeCovers(scope, requiredScope) && (best === null || scope < best)) {
      best = scope;
    }
  }
  return best;
}
