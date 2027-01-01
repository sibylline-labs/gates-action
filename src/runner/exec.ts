/**
 * Bounded argv-only subprocess execution, piped output sanitization,
 * stripped clean-room environment builder, and git context discovery.
 */

import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { sha256Hex } from "../core/canonical";

export const MAX_OUTPUT_BYTES = 256 * 1024;
export const DEFAULT_TIMEOUT_MS = 120_000;

// Full ANSI escape sequences (CSI private modes, OSC, charset switches) + spinner glyphs
const ANSI_RE =
  // eslint-disable-next-line no-control-regex
  /[\x1b\x9b][[\]()#;?]*[0-9;]*[A-Za-z@-~]|\x1b\].*?\x07|\x1b[()][A-Za-z0-9]/g;

export function stripAnsi(raw: string): string {
  return raw
    .replace(ANSI_RE, "")
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => (line.includes("\r") ? (line.split("\r").pop() ?? "") : line))
    .join("\n");
}

export function truncateOutput(raw: string, maxBytes = MAX_OUTPUT_BYTES): string {
  const clean = stripAnsi(raw);
  const enc = new TextEncoder();
  const bytes = enc.encode(clean);
  if (bytes.byteLength <= maxBytes) return clean;
  const sliced = new TextDecoder("utf-8", { fatal: false }).decode(bytes.subarray(0, maxBytes));
  return `${sliced}\n...[truncated]`;
}

export interface CommandOptions {
  readonly cwd: string;
  readonly env?: Readonly<Record<string, string | undefined>>;
  readonly timeoutMs?: number;
  readonly maxOutputBytes?: number;
  /** Return stdout byte for byte: no ANSI stripping, line-ending repair, or truncation. */
  readonly raw?: boolean;
  readonly input?: string;
  /** Bytes of output after which the process is stopped and the call fails. */
  readonly maxBuffer?: number;
}

export interface CommandResult {
  readonly status: number;
  readonly stdout: string;
  readonly stderr: string;
  readonly timedOut: boolean;
  readonly notFound: boolean;
  readonly errorCode?: string;
}

/** Execute a subprocess strictly with argv (`shell: false`), bounded timeout, and capped output. */
export function runCommand(argv: ReadonlyArray<string>, options: CommandOptions): CommandResult {
  const [cmd, ...args] = argv;
  if (cmd === undefined || cmd.length === 0) {
    return { status: 1, stdout: "", stderr: "Empty command argv", timedOut: false, notFound: true };
  }
  const res = spawnSync(cmd, args, {
    cwd: options.cwd,
    env: options.env as NodeJS.ProcessEnv | undefined,
    timeout: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    maxBuffer: options.maxBuffer ?? 8 * 1024 * 1024,
    ...(options.input !== undefined ? { input: options.input } : {}),
    encoding: "utf8",
    shell: false,
  });
  const err = res.error as (NodeJS.ErrnoException | undefined);
  const timedOut = err?.code === "ETIMEDOUT" || res.signal === "SIGTERM";
  const notFound = err?.code === "ENOENT";
  const cap = options.maxOutputBytes ?? MAX_OUTPUT_BYTES;
  const stdout = options.raw === true ? (res.stdout ?? "") : truncateOutput(res.stdout ?? "", cap);
  const stderr = truncateOutput(
    res.stderr ?? (err !== undefined && !notFound && !timedOut ? err.message : ""),
    cap,
  );
  return {
    status: res.status ?? (timedOut ? 124 : 1),
    stdout,
    stderr,
    timedOut,
    notFound,
    ...(err?.code !== undefined ? { errorCode: err.code } : {}),
  };
}

/** Build a stripped clean-room environment containing zero host secrets or platform tokens. */
export function buildCleanEnv(
  sourceEnv: Readonly<Record<string, string | undefined>>,
  homeDir: string,
  extra?: Readonly<Record<string, string>>,
): Record<string, string> {
  const out: Record<string, string> = {
    PATH: sourceEnv.PATH ?? "/usr/local/bin:/usr/bin:/bin",
    HOME: homeDir,
    TMPDIR: homeDir,
    LANG: sourceEnv.LANG ?? "C.UTF-8",
    LC_ALL: sourceEnv.LC_ALL ?? "C.UTF-8",
    TERM: "dumb",
    NO_COLOR: "1",
    CI: "true",
    npm_config_update_notifier: "false",
    npm_config_fund: "false",
    npm_config_audit: "false",
  };
  if (sourceEnv.SYSTEMROOT !== undefined) out.SYSTEMROOT = sourceEnv.SYSTEMROOT;
  if (extra !== undefined) {
    for (const [k, v] of Object.entries(extra)) out[k] = v;
  }
  return out;
}

export interface GitContext {
  readonly isGitRepo: boolean;
  readonly subjectSha: string;
  readonly branch?: string;
  readonly changedFiles: ReadonlyArray<string>;
  /** Why the base diff could not be computed. `changedFiles` is then empty for want of an answer. */
  readonly diffError?: string;
  readonly actor: string;
}

function walkWorkspaceFiles(root: string, dir = root, acc: Array<string> = []): Array<string> {
  if (!existsSync(dir)) return acc;
  for (const entry of readdirSync(dir)) {
    if (entry === ".git" || entry === "node_modules" || entry === ".scratch" || entry === ".gates-tmp") continue;
    const full = join(dir, entry);
    const st = statSync(full, { throwIfNoEntry: false });
    if (st === undefined) continue;
    if (st.isDirectory()) walkWorkspaceFiles(root, full, acc);
    else if (st.isFile()) acc.push(relative(root, full).replaceAll("\\", "/"));
  }
  return acc;
}

export type MergeBase = { readonly ok: true; readonly sha: string } | { readonly ok: false; readonly error: string };

/** The one commit a change is compared with. A history with several has no single answer, and git would pick one by date. */
export function findMergeBase(base: string, head: string, label: string, options: Required<Pick<CommandOptions, "cwd" | "env">>): MergeBase {
  const res = runCommand(["git", "merge-base", "--all", "--end-of-options", base, head], { cwd: options.cwd, env: options.env, timeoutMs: 15_000, raw: true });
  const [sha, ...others] = res.status === 0 ? res.stdout.split("\n").filter(Boolean) : [];
  if (sha === undefined) return { ok: false, error: `No merge-base with ${label}; fetch full history (fetch-depth: 0) and pass a base ref that exists` };
  if (others.length > 0) return { ok: false, error: `${others.length + 1} merge-bases with ${label}, so the change has no single starting point. Merge ${label} into the change` };
  return { ok: true, sha };
}

export async function resolveGitContext(options: {
  readonly cwd: string;
  readonly baseRef?: string;
  readonly headRef?: string;
  readonly explicitFiles?: ReadonlyArray<string>;
  readonly actorOverride?: string;
  readonly env: Readonly<Record<string, string | undefined>>;
}): Promise<GitContext> {
  const head = runCommand(["git", "rev-parse", "HEAD"], { cwd: options.cwd, env: options.env, timeoutMs: 10_000 });
  const isGitRepo = head.status === 0 && /^[0-9a-f]{40}$/.test(head.stdout.trim());

  let branch: string | undefined;
  let changedFiles: Array<string>;
  let subjectSha: string;
  let diffError: string | undefined;
  let actor = options.actorOverride ?? options.env.GITHUB_ACTOR ?? "";

  if (isGitRepo) {
    subjectSha = head.stdout.trim();
    const br = runCommand(["git", "rev-parse", "--abbrev-ref", "HEAD"], { cwd: options.cwd, env: options.env, timeoutMs: 10_000 });
    if (br.status === 0 && br.stdout.trim().length > 0 && br.stdout.trim() !== "HEAD") {
      branch = br.stdout.trim();
    } else if (options.env.GITHUB_REF_NAME !== undefined && options.env.GITHUB_REF_NAME.length > 0) {
      branch = options.env.GITHUB_REF_NAME;
    }
    if (actor.length === 0) {
      const email = runCommand(["git", "config", "user.email"], { cwd: options.cwd, env: options.env, timeoutMs: 5_000 });
      actor = email.status === 0 && email.stdout.trim().length > 0 ? email.stdout.trim() : "local-runner";
    }
    if (options.explicitFiles !== undefined) {
      changedFiles = [...options.explicitFiles];
    } else if (options.baseRef !== undefined && options.baseRef.length > 0) {
      const target = options.headRef ?? "HEAD";
      // `--no-renames` lists a moved file under its old path too, and `-z` keeps non-ASCII paths unquoted.
      const fork = findMergeBase(options.baseRef, target, options.baseRef, options);
      const diff = fork.ok
        ? runCommand(["git", "diff", "--name-only", "--no-renames", "-z", fork.sha, target, "--"], { cwd: options.cwd, env: options.env, timeoutMs: 15_000, raw: true })
        : undefined;
      if (!fork.ok) diffError = fork.error;
      else if (diff?.status !== 0) diffError = "git diff failed";
      changedFiles = diff?.status === 0 ? diff.stdout.split("\0").filter(Boolean) : [];
    } else {
      const ls = runCommand(["git", "ls-files", "-z"], { cwd: options.cwd, env: options.env, timeoutMs: 15_000, raw: true });
      changedFiles = ls.status === 0 ? ls.stdout.split("\0").filter(Boolean) : [];
    }
  } else {
    changedFiles = options.explicitFiles !== undefined ? [...options.explicitFiles] : walkWorkspaceFiles(options.cwd).sort();
    subjectSha = await sha256Hex(changedFiles.join("\n"));
    if (actor.length === 0) actor = "local-runner";
  }

  return {
    isGitRepo,
    subjectSha,
    ...(branch !== undefined ? { branch } : {}),
    changedFiles: [...new Set(changedFiles)].sort(),
    ...(diffError !== undefined ? { diffError } : {}),
    actor,
  };
}
