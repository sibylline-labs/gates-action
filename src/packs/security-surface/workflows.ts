/**
 * Static facts about `.github/workflows/*.{yml,yaml}` for the `security-surface` CI checks.
 * Pure parsing: no execution, fail closed on unparseable or oversize files.
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { parseDocument } from "yaml";

const MAX_WORKFLOW_BYTES = 1_048_576;
const WORKFLOW_FILE_RE = /\.ya?ml$/;
const SECRET_REF_RE = /\$\{\{[^}]*\bsecrets\.([A-Za-z0-9_]+)/g;
const DEPLOY_RE =
  /\b(?:deploy|release|publish|ship|wrangler|kubectl\s+apply|terraform\s+apply|docker\s+push|npm\s+publish|gh\s+release)\b/i;
const ANCESTRY_RE = /\bmerge-base\s+--is-ancestor\b/;

export interface JobFacts {
  readonly id: string;
  readonly hasEnvironment: boolean;
  readonly deploys: boolean;
  readonly readsSecrets: boolean;
}

export interface WorkflowFacts {
  readonly file: string;
  readonly pushTags: boolean;
  /** push to arbitrary branches (anything other than a literal `main`/`master` allowlist), or any pull_request(_target). */
  readonly unguardedBranchTrigger: boolean;
  readonly hasAncestryCheck: boolean;
  /** secrets referenced outside `jobs:` (top-level `env`, `on.workflow_call`, ...) apply to every job. */
  readonly workflowReadsSecrets: boolean;
  readonly jobs: ReadonlyArray<JobFacts>;
}

export type WorkflowScan =
  | { readonly ok: true; readonly facts: WorkflowFacts }
  | { readonly ok: false; readonly file: string; readonly reason: string };

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function triggerNames(on: unknown): ReadonlyArray<string> {
  if (typeof on === "string") return [on];
  if (Array.isArray(on)) return on.filter((x): x is string => typeof x === "string");
  if (isRecord(on)) return Object.keys(on);
  return [];
}

function stringList(v: unknown): ReadonlyArray<string> {
  if (typeof v === "string") return [v];
  if (Array.isArray(v)) return v.filter((x): x is string => typeof x === "string");
  return [];
}

function pushFilter(on: unknown): Record<string, unknown> {
  return isRecord(on) && isRecord(on.push) ? on.push : {};
}

function pushesTags(on: unknown): boolean {
  const names = triggerNames(on);
  if (!names.includes("push")) return false;
  const f = pushFilter(on);
  // a push trigger with no branch filter also fires on tags
  return "tags" in f || "tags-ignore" in f || !("branches" in f || "branches-ignore" in f);
}

function pushesArbitraryBranches(on: unknown): boolean {
  if (!triggerNames(on).includes("push")) return false;
  const f = pushFilter(on);
  if ("branches" in f) {
    const branches = stringList(f.branches);
    return branches.length === 0 || !branches.every((b) => b === "main" || b === "master");
  }
  if ("branches-ignore" in f) return true;
  // a tags-only push filter never runs on branch pushes
  return !("tags" in f || "tags-ignore" in f);
}

function secretRefs(value: unknown): number {
  const text = JSON.stringify(value) ?? "";
  let n = 0;
  for (const m of text.matchAll(SECRET_REF_RE)) {
    if (m[1] !== "GITHUB_TOKEN") n++;
  }
  return n;
}

function jobFacts(id: string, job: unknown): JobFacts {
  const body = isRecord(job) ? job : {};
  const env = body.environment;
  const hasEnvironment =
    (typeof env === "string" && env.length > 0) ||
    (isRecord(env) && typeof env.name === "string" && env.name.length > 0);
  const inheritsSecrets = body.secrets === "inherit";
  const text = JSON.stringify({ id, name: body.name, steps: body.steps, uses: body.uses, with: body.with }) ?? "";
  return {
    id,
    hasEnvironment,
    deploys: DEPLOY_RE.test(text),
    readsSecrets: inheritsSecrets || secretRefs(job) > 0,
  };
}

export function scanWorkflowSource(file: string, source: string): WorkflowScan {
  const doc = parseDocument(source);
  if (doc.errors.length > 0) return { ok: false, file, reason: `YAML parse error: ${doc.errors[0]!.code}` };
  const root: unknown = doc.toJS();
  if (!isRecord(root)) return { ok: false, file, reason: "workflow root is not a mapping" };
  const on = root.on ?? root["true"];
  const { jobs, ...rest } = root;
  const jobMap = isRecord(jobs) ? jobs : {};
  const names = triggerNames(on);
  return {
    ok: true,
    facts: {
      file,
      pushTags: pushesTags(on),
      unguardedBranchTrigger:
        pushesArbitraryBranches(on) || names.includes("pull_request") || names.includes("pull_request_target"),
      hasAncestryCheck: ANCESTRY_RE.test(JSON.stringify(jobMap) ?? ""),
      workflowReadsSecrets: secretRefs(rest) > 0,
      jobs: Object.entries(jobMap).map(([id, job]) => jobFacts(id, job)),
    },
  };
}

export function scanWorkflows(cwd: string): { readonly dirExists: boolean; readonly scans: ReadonlyArray<WorkflowScan> } {
  const dir = join(cwd, ".github", "workflows");
  if (!existsSync(dir)) return { dirExists: false, scans: [] };
  const scans: WorkflowScan[] = [];
  for (const name of readdirSync(dir).sort()) {
    if (!WORKFLOW_FILE_RE.test(name)) continue;
    const rel = `.github/workflows/${name}`;
    const full = join(dir, name);
    if (statSync(full).size > MAX_WORKFLOW_BYTES) {
      scans.push({ ok: false, file: rel, reason: `workflow exceeds ${MAX_WORKFLOW_BYTES} bytes` });
      continue;
    }
    scans.push(scanWorkflowSource(rel, readFileSync(full, "utf8")));
  }
  return { dirExists: true, scans };
}
