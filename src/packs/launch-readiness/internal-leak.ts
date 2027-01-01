/**
 * `launch-readiness/zero-internal-leak` — fail closed on tracker issue prefixes,
 * internal domains, private planning/secret-store paths, forbidden terms, and
 * secret literals across tracked files, file paths, and commit messages.
 */

import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import type { AttestationDiagnostic } from "../../core/attestation";
import { redact } from "../../core/redact";
import { runCommand } from "../../runner/exec";
import type { CheckExecutionResult, CheckRunContext } from "../../runner/types";
import {
  DEFAULT_FORBIDDEN_DOMAINS,
  DEFAULT_FORBIDDEN_PATHS,
  DEFAULT_SKIP_PATHS,
  DEVICE_USER_CODE_RE,
  PEM_PRIVATE_KEY_RE,
  SECRET_LITERAL_RE,
  STANDARD_PREFIXES,
  TRACKER_KEY_RE,
} from "./leak-rules";

const IGNORE_CONFIG_FILES = new Set([".gitignore", ".npmignore", ".dockerignore"]);
const isBinaryBuffer = (buf: Buffer): boolean => buf.subarray(0, 8000).includes(0);

function stringArray(raw: unknown): Array<string> {
  return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string" && x.length > 0) : [];
}

function listFilesToScan(cwd: string, env: Readonly<Record<string, string | undefined>>): Array<string> {
  const realRoot = realpathSync(cwd);
  const gitLs = runCommand(["git", "ls-files", "-z"], { cwd, env, timeoutMs: 15_000 });
  const candidates: Array<string> = [];
  if (gitLs.status === 0) {
    for (const p of gitLs.stdout.split("\0")) {
      if (p.length > 0) candidates.push(p);
    }
  } else {
    const walk = (dir: string): void => {
      for (const entry of readdirSync(dir).sort()) {
        if (entry === ".git" || entry === "node_modules" || entry === ".scratch" || entry === ".gates-tmp") continue;
        const full = join(dir, entry);
        const st = lstatSync(full, { throwIfNoEntry: false });
        if (st === undefined || st.isSymbolicLink()) continue;
        if (st.isDirectory()) walk(full);
        else if (st.isFile()) candidates.push(relative(cwd, full).replaceAll("\\", "/"));
      }
    };
    walk(cwd);
  }
  const safe: Array<string> = [];
  for (const rel of candidates) {
    const full = resolve(cwd, rel);
    const lst = lstatSync(full, { throwIfNoEntry: false });
    if (lst === undefined || !lst.isFile() || lst.isSymbolicLink()) continue;
    try {
      const rp = realpathSync(full);
      if (rp !== realRoot && !rp.startsWith(`${realRoot}/`)) continue;
    } catch {
      continue;
    }
    safe.push(rel);
  }
  return safe.sort();
}

export function runZeroInternalLeakCheck(
  config: Readonly<Record<string, unknown>>,
  ctx: CheckRunContext,
): CheckExecutionResult {
  const customPrefixes = stringArray(config.forbidden_prefixes).map((p) => p.replace(/-$/, "").toUpperCase());
  const allowedPrefixes = new Set([...STANDARD_PREFIXES, ...stringArray(config.allowed_prefixes).map((p) => p.toUpperCase())]);
  const domains = [...DEFAULT_FORBIDDEN_DOMAINS, ...stringArray(config.forbidden_domains)];
  const paths = [...DEFAULT_FORBIDDEN_PATHS, ...stringArray(config.forbidden_paths)];
  const terms = stringArray(config.forbidden_terms);
  const skipPaths = new Set([...DEFAULT_SKIP_PATHS, ...stringArray(config.allow_paths)]);
  const scanHistory = config.scan_history !== false;
  const maxFindings = 50;

  const diagnostics: Array<AttestationDiagnostic> = [];
  const pushHit = (diag: AttestationDiagnostic): void => {
    if (diagnostics.length < maxFindings) diagnostics.push(diag);
  };

  const leadingCompoundAllowed = (line: string, index: number): boolean => {
    if (index < 2 || line[index - 1] !== "-") return false;
    let start = index - 2;
    while (start > 0 && /[A-Z]/.test(line[start - 1]!)) start--;
    const head = line.slice(start, index - 1);
    return head.length >= 2 && allowedPrefixes.has(head) && (start === 0 || !/[A-Za-z0-9]/.test(line[start - 1]!));
  };

  const scanText = (label: string, text: string): void => {
    const deviceCodes = new Set<string>();
    DEVICE_USER_CODE_RE.lastIndex = 0;
    for (const dm of text.matchAll(DEVICE_USER_CODE_RE)) {
      if (dm[1] !== undefined) deviceCodes.add(dm[1]);
    }

    const normalized = text.replace(/\r\n/g, "\n");
    for (const m of normalized.matchAll(PEM_PRIVATE_KEY_RE)) {
      pushHit({
        code: "internal_leak_detected",
        severity: "error",
        path: label,
        line: normalized.slice(0, m.index).split("\n").length,
        message: "Secret literal detected: PEM private key block",
      });
    }

    const lines = normalized.split("\n");
    for (let i = 0; i < lines.length && diagnostics.length < maxFindings; i++) {
      const line = lines[i]!;
      const lower = line.toLowerCase();
      const lineNo = i + 1;

      TRACKER_KEY_RE.lastIndex = 0;
      for (const m of line.matchAll(TRACKER_KEY_RE)) {
        const prefix = m[1]!;
        const idx = m.index ?? 0;
        const isCustomForbidden = customPrefixes.includes(prefix);
        const isExempt =
          !isCustomForbidden &&
          (allowedPrefixes.has(prefix) || deviceCodes.has(m[0]) || leadingCompoundAllowed(line, idx));
        if (!isExempt) {
          pushHit({
            code: "internal_leak_detected",
            severity: "error",
            path: label,
            line: lineNo,
            message: `Forbidden tracker key (${m[0]}) detected: ${redact(line.trim()).text.slice(0, 120)}`,
          });
        }
      }
      for (const prefix of customPrefixes) {
        const re = new RegExp(`(?:^|[^a-z0-9])${prefix.toLowerCase()}-\\d+(?:[^a-z0-9]|$)`);
        if (re.test(lower) && !new RegExp(`\\b${prefix}-\\d+\\b`).test(line)) {
          pushHit({
            code: "internal_leak_detected",
            severity: "error",
            path: label,
            line: lineNo,
            message: `Forbidden lowercase tracker key (${prefix}-*) detected`,
          });
        }
      }
      for (const dom of domains) {
        if (lower.includes(dom.toLowerCase())) {
          pushHit({
            code: "internal_leak_detected",
            severity: "error",
            path: label,
            line: lineNo,
            message: `Internal domain/host "${dom}" detected`,
          });
        }
      }
      if (!IGNORE_CONFIG_FILES.has(label)) {
        for (const privPath of paths) {
          if (lower.includes(privPath.toLowerCase())) {
            pushHit({
              code: "internal_leak_detected",
              severity: "error",
              path: label,
              line: lineNo,
              message: `Private path "${privPath}" detected`,
            });
          }
        }
      }
      for (const term of terms) {
        if (lower.includes(term.toLowerCase())) {
          pushHit({
            code: "internal_leak_detected",
            severity: "error",
            path: label,
            line: lineNo,
            message: `Forbidden internal term "${term}" detected`,
          });
        }
      }
      SECRET_LITERAL_RE.lastIndex = 0;
      if (SECRET_LITERAL_RE.test(line)) {
        pushHit({
          code: "internal_leak_detected",
          severity: "error",
          path: label,
          line: lineNo,
          message: `Secret literal detected: ${redact(line.trim()).text.slice(0, 120)}`,
        });
      }
    }
  };

  const files = listFilesToScan(ctx.cwd, ctx.env);
  let filesScanned = 0;
  for (const rel of files) {
    if (skipPaths.has(rel)) continue;
    scanText(rel, rel);
    const full = resolve(ctx.cwd, rel);
    if (!existsSync(full)) continue;
    const buf = readFileSync(full);
    if (isBinaryBuffer(buf)) continue;
    filesScanned++;
    scanText(rel, buf.toString("utf8"));
  }

  let commitsScanned = 0;
  if (scanHistory) {
    const log = runCommand(["git", "log", "--format=%H%x1e%B%x1d", "-n", "200"], {
      cwd: ctx.cwd,
      env: ctx.env,
      timeoutMs: 15_000,
    });
    if (log.status === 0) {
      for (const record of log.stdout.split("\x1d")) {
        const sep = record.indexOf("\x1e");
        if (sep === -1) continue;
        const sha = record.slice(0, sep).trim();
        const msg = record.slice(sep + 1);
        if (sha.length === 0) continue;
        commitsScanned++;
        scanText(`commit:${sha.slice(0, 10)}`, msg);
      }
    }
  }

  const passed = diagnostics.length === 0;
  return {
    verdict: passed ? "pass" : "fail",
    evidence: {
      kind: "check-output",
      summary: passed
        ? `Zero internal leaks across ${filesScanned} file(s) and ${commitsScanned} commit message(s)`
        : `Detected ${diagnostics.length} internal leak finding(s)`,
      details: { files_scanned: filesScanned, commits_scanned: commitsScanned, findings: diagnostics.length },
      ...(diagnostics.length > 0 ? { diagnostics } : {}),
    },
  };
}
