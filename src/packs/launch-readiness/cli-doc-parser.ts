/**
 * Pure Markdown fenced-shell CLI invocation parser for `launch-readiness/public-cli-parity`.
 *
 * Handles:
 *  - `bash` / `sh` / `shell` / `zsh` / `console` fenced code blocks (CRLF and LF)
 *  - `\` line continuations, `#` comments, leading `$ ` prompts
 *  - chains (`&&`, `||`, `;`, `|`), `KEY=VAL` / `env` prefixes, `npx`/`bunx`/`pnpx`/`node`/`bun run`
 *  - quoted arguments (so `--actor "--fake"` is never misparsed as a flag)
 *  - `--` passthrough cutoff, `--flag=value`, and short-flag clusters (`-vh`)
 */

import { binBasename } from "./package-discovery";

export interface ParsedCliInvocation {
  readonly file: string;
  readonly line: number;
  readonly bin: string;
  readonly verb?: string;
  readonly flags: ReadonlyArray<string>;
}

interface ShellToken {
  readonly value: string;
  readonly quoted: boolean;
}

const SHELL_FENCE_RE = /^```(?:bash|sh|shell|zsh|console)\s*$/i;
const RUNNER_PREFIXES = new Set(["npx", "bunx", "pnpx", "env"]);
const ENV_ASSIGN_RE = /^[A-Za-z_][A-Za-z0-9_]*=/;

function splitShellSegments(commandLine: string): Array<string> {
  const segments: Array<string> = [];
  let cur = "";
  let quote: "'" | '"' | null = null;
  for (let i = 0; i < commandLine.length; i++) {
    const ch = commandLine[i]!;
    if (quote !== null) {
      if (ch === "\\" && quote === '"' && i + 1 < commandLine.length) {
        cur += ch + commandLine[++i]!;
        continue;
      }
      if (ch === quote) quote = null;
      cur += ch;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      cur += ch;
      continue;
    }
    if (ch === "#") break;
    if (ch === ";" || ch === "|") {
      if (ch === "|" && commandLine[i + 1] === "|") i++;
      if (cur.trim().length > 0) segments.push(cur.trim());
      cur = "";
      continue;
    }
    if (ch === "&" && commandLine[i + 1] === "&") {
      i++;
      if (cur.trim().length > 0) segments.push(cur.trim());
      cur = "";
      continue;
    }
    cur += ch;
  }
  if (cur.trim().length > 0) segments.push(cur.trim());
  return segments;
}

function tokenizeShell(segment: string): Array<ShellToken> {
  const tokens: Array<ShellToken> = [];
  let cur = "";
  let quote: "'" | '"' | null = null;
  let hasToken = false;
  let wasQuoted = false;
  for (let i = 0; i < segment.length; i++) {
    const ch = segment[i]!;
    if (quote !== null) {
      if (ch === "\\" && quote === '"' && i + 1 < segment.length) {
        cur += segment[++i]!;
        continue;
      }
      if (ch === quote) {
        quote = null;
        continue;
      }
      cur += ch;
      hasToken = true;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      hasToken = true;
      wasQuoted = true;
      continue;
    }
    if (/\s/.test(ch)) {
      if (hasToken) {
        tokens.push({ value: cur, quoted: wasQuoted });
        cur = "";
        hasToken = false;
        wasQuoted = false;
      }
      continue;
    }
    cur += ch;
    hasToken = true;
  }
  if (hasToken) tokens.push({ value: cur, quoted: wasQuoted });
  return tokens;
}

export function parseDocCliInvocations(
  fileRel: string,
  content: string,
  binNames: ReadonlySet<string>,
  binPathBasenames: ReadonlyMap<string, string>,
): Array<ParsedCliInvocation> {
  const results: Array<ParsedCliInvocation> = [];
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  let inFence = false;
  let acc = "";
  let accLine = 0;

  const flushLine = (rawLine: string, lineNo: number): void => {
    const stripped = rawLine.trim().replace(/^\$\s+/, "");
    if (stripped.length === 0 || stripped.startsWith("#")) return;
    for (const seg of splitShellSegments(stripped)) {
      const toks = tokenizeShell(seg);
      let idx = 0;
      while (
        idx < toks.length &&
        !toks[idx]!.quoted &&
        (ENV_ASSIGN_RE.test(toks[idx]!.value) || RUNNER_PREFIXES.has(toks[idx]!.value))
      ) {
        const cur = toks[idx]!.value;
        idx++;
        if (cur === "npx" || cur === "bunx" || cur === "pnpx") {
          while (idx < toks.length && !toks[idx]!.quoted && toks[idx]!.value.startsWith("-")) idx++;
        }
      }
      if (idx < toks.length && !toks[idx]!.quoted && (toks[idx]!.value === "node" || toks[idx]!.value === "bun")) {
        if (toks[idx + 1]?.value === "run" && !toks[idx + 1]!.quoted) idx += 2;
        else idx += 1;
      }
      const head = toks[idx];
      if (head === undefined) continue;
      const matchedBin = binNames.has(head.value) ? head.value : binPathBasenames.get(binBasename(head.value));
      if (matchedBin === undefined) continue;

      const rest = toks.slice(idx + 1);
      let verb: string | undefined;
      const flags: Array<string> = [];
      for (const tok of rest) {
        if (!tok.quoted && tok.value === "--") break;
        if (!tok.quoted && tok.value.startsWith("--") && tok.value.length > 2) {
          const eq = tok.value.indexOf("=");
          flags.push(eq === -1 ? tok.value : tok.value.slice(0, eq));
        } else if (!tok.quoted && tok.value.startsWith("-") && tok.value.length > 1 && !/^-\d/.test(tok.value)) {
          for (const ch of tok.value.slice(1)) flags.push(`-${ch}`);
        } else if (verb === undefined && flags.length === 0 && !tok.quoted && /^[a-z][a-z0-9_-]*$/.test(tok.value)) {
          verb = tok.value;
        }
      }
      results.push({ file: fileRel, line: lineNo, bin: matchedBin, ...(verb !== undefined ? { verb } : {}), flags });
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const trimmed = line.trim();
    if (!inFence) {
      if (SHELL_FENCE_RE.test(trimmed)) inFence = true;
      continue;
    }
    if (trimmed.startsWith("```")) {
      if (acc.length > 0) flushLine(acc, accLine);
      acc = "";
      inFence = false;
      continue;
    }
    if (acc.length === 0) accLine = i + 1;
    if (line.trimEnd().endsWith("\\")) {
      acc += `${line.trimEnd().slice(0, -1)} `;
    } else {
      flushLine(`${acc}${line}`, accLine);
      acc = "";
    }
  }
  return results;
}
