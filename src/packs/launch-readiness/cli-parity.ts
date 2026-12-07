/**
 * `launch-readiness/public-cli-parity` — parse fenced shell CLI invocations in
 * README.md and docs/** against the live binary's `--help` and subcommand usage tree.
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import type { AttestationDiagnostic } from "../../core/attestation";
import { runCommand } from "../../runner/exec";
import type { CheckExecutionResult, CheckRunContext } from "../../runner/types";
import { parseDocCliInvocations } from "./cli-doc-parser";
import { binBasename, discoverPackage, resolveBinArgv } from "./package-discovery";

interface HelpTree {
  readonly commands: ReadonlySet<string>;
  readonly globalFlags: ReadonlySet<string>;
  readonly subcommandFlags: ReadonlyMap<string, ReadonlySet<string>>;
}

const BUILTIN_VERBS = new Set(["help", "version"]);

function extractFlagsFromText(text: string): Set<string> {
  const flags = new Set<string>();
  for (const m of text.matchAll(/(?:^|[\s,[\](|])(--[a-z][a-z0-9-]*)/g)) {
    flags.add(m[1]!);
  }
  for (const m of text.matchAll(/(?:^|[\s,[\](|])(-[A-Za-z])(?=[\s,[\])|<>=]|$)/g)) {
    flags.add(m[1]!);
  }
  return flags;
}

function extractCommandsFromHelp(text: string): Set<string> {
  const commands = new Set<string>();
  const lines = text.split("\n");
  let inCommands = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (/^(?:commands|subcommands):?$/i.test(trimmed)) {
      inCommands = true;
      continue;
    }
    if (inCommands) {
      if (trimmed.length === 0) {
        if (commands.size > 0) inCommands = false;
        continue;
      }
      if (!/^\s+/.test(line) && /^[A-Z][A-Za-z\s]+:?$/.test(trimmed)) {
        inCommands = false;
        continue;
      }
      const left = trimmed.split(/\s{2,}/)[0] ?? "";
      for (const part of left.split(",")) {
        const tok = part.trim().split(/\s+/)[0] ?? "";
        if (/^[a-z][a-z0-9_-]*$/.test(tok)) commands.add(tok);
      }
    }
  }
  return commands;
}

function buildHelpTree(binArgv: ReadonlyArray<string>, ctx: CheckRunContext): HelpTree | string {
  const top = runCommand([...binArgv, "--help"], { cwd: ctx.cwd, env: ctx.env, timeoutMs: 15_000 });
  if (top.notFound) return `Binary executable not found: ${binArgv.join(" ")}`;
  const topOut = `${top.stdout}\n${top.stderr}`;
  if (top.status !== 0 && topOut.trim().length === 0) {
    return `Binary --help failed with status ${top.status}`;
  }
  const commands = extractCommandsFromHelp(topOut);
  const globalFlags = extractFlagsFromText(topOut);
  globalFlags.add("--help");
  globalFlags.add("-h");

  const subcommandFlags = new Map<string, ReadonlySet<string>>();
  for (const cmd of commands) {
    const flags = new Set<string>(globalFlags);
    const subHelp = runCommand([...binArgv, cmd, "--help"], { cwd: ctx.cwd, env: ctx.env, timeoutMs: 10_000 });
    const subHelpText = `${subHelp.stdout}\n${subHelp.stderr}`;
    for (const f of extractFlagsFromText(subHelpText)) flags.add(f);

    if (subHelp.status !== 0 || /unknown flag:\s*--help/i.test(subHelpText)) {
      const bare = runCommand([...binArgv, cmd], { cwd: ctx.cwd, env: ctx.env, timeoutMs: 10_000 });
      for (const f of extractFlagsFromText(`${bare.stdout}\n${bare.stderr}`)) flags.add(f);
    }
    subcommandFlags.set(cmd, flags);
  }
  return { commands, globalFlags, subcommandFlags };
}

function collectMarkdownFiles(cwd: string, configured?: ReadonlyArray<string>): Array<string> {
  if (configured !== undefined) return configured.filter((p) => existsSync(resolve(cwd, p)));
  const out: Array<string> = [];
  if (existsSync(join(cwd, "README.md"))) out.push("README.md");
  const docsDir = join(cwd, "docs");
  const walk = (dir: string): void => {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir).sort()) {
      const full = join(dir, entry);
      const st = statSync(full, { throwIfNoEntry: false });
      if (st?.isDirectory()) walk(full);
      else if (st?.isFile() && entry.endsWith(".md")) out.push(relative(cwd, full).replaceAll("\\", "/"));
    }
  };
  walk(docsDir);
  return out;
}

export function runPublicCliParityCheck(
  config: Readonly<Record<string, unknown>>,
  ctx: CheckRunContext,
): CheckExecutionResult {
  const pkgDirOverride = typeof config.package_dir === "string" ? config.package_dir : undefined;
  const pkg = discoverPackage(ctx.cwd, pkgDirOverride);
  const binNames = new Set<string>();
  const binArgvs = new Map<string, ReadonlyArray<string>>();
  const binPathBasenames = new Map<string, string>();

  if (
    Array.isArray(config.command) &&
    config.command.every((x) => typeof x === "string") &&
    typeof config.bin_name === "string"
  ) {
    binNames.add(config.bin_name);
    binArgvs.set(config.bin_name, config.command as ReadonlyArray<string>);
  } else if (pkg !== null && Object.keys(pkg.bins).length > 0) {
    for (const [name, relBin] of Object.entries(pkg.bins)) {
      const absBin = resolve(pkg.packageDir, relBin);
      if (!existsSync(absBin)) {
        return {
          verdict: "fail",
          evidence: {
            kind: "check-output",
            summary: `Declared CLI binary "${name}" does not exist at ${relBin}`,
            diagnostics: [{ code: "cli_binary_missing", severity: "error", message: `Missing binary "${name}" at ${relBin}` }],
          },
        };
      }
      binNames.add(name);
      binArgvs.set(name, resolveBinArgv(absBin));
      binPathBasenames.set(binBasename(relBin), name);
    }
  } else {
    return {
      verdict: "fail",
      evidence: {
        kind: "check-output",
        summary: "No package.json bin entry or config.command found for CLI parity check",
        diagnostics: [{ code: "cli_binary_missing", severity: "error", message: "Declare package.json bin or config.command" }],
      },
    };
  }

  const trees = new Map<string, HelpTree>();
  for (const [name, argv] of binArgvs) {
    const built = buildHelpTree(argv, ctx);
    if (typeof built === "string") {
      return {
        verdict: "fail",
        evidence: {
          kind: "check-output",
          summary: built,
          diagnostics: [{ code: "cli_binary_missing", severity: "error", message: built }],
        },
      };
    }
    trees.set(name, built);
  }

  const docFiles = collectMarkdownFiles(
    ctx.cwd,
    Array.isArray(config.doc_files) ? config.doc_files.filter((x): x is string => typeof x === "string") : undefined,
  );
  const diagnostics: Array<AttestationDiagnostic> = [];
  let checkedInvocations = 0;

  for (const rel of docFiles) {
    const content = readFileSync(resolve(ctx.cwd, rel), "utf8");
    const invocations = parseDocCliInvocations(rel, content, binNames, binPathBasenames);
    for (const inv of invocations) {
      checkedInvocations++;
      const tree = trees.get(inv.bin)!;
      if (inv.verb !== undefined && tree.commands.size > 0 && !tree.commands.has(inv.verb) && !BUILTIN_VERBS.has(inv.verb)) {
        diagnostics.push({
          code: "cli_parity_failed",
          severity: "error",
          path: inv.file,
          line: inv.line,
          message: `Documented verb "${inv.bin} ${inv.verb}" is absent from --help (known: ${[...tree.commands].sort().join(", ")})`,
        });
        continue;
      }
      const allowedFlags =
        inv.verb !== undefined && tree.subcommandFlags.has(inv.verb)
          ? tree.subcommandFlags.get(inv.verb)!
          : tree.globalFlags;
      for (const flag of inv.flags) {
        if (!allowedFlags.has(flag)) {
          diagnostics.push({
            code: "cli_parity_failed",
            severity: "error",
            path: inv.file,
            line: inv.line,
            message: `Documented flag "${flag}" on "${inv.bin}${inv.verb ? ` ${inv.verb}` : ""}" is absent from --help`,
          });
        }
      }
    }
  }

  const passed = diagnostics.length === 0;
  return {
    verdict: passed ? "pass" : "fail",
    evidence: {
      kind: "check-output",
      summary: passed
        ? `Verified ${checkedInvocations} documented CLI invocation(s) across ${docFiles.length} doc file(s)`
        : `Found ${diagnostics.length} CLI parity mismatch(es) across ${docFiles.length} doc file(s)`,
      details: {
        bins: [...binNames].sort(),
        doc_files: docFiles,
        checked_invocations: checkedInvocations,
      },
      ...(diagnostics.length > 0 ? { diagnostics } : {}),
    },
  };
}
