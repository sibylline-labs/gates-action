/**
 * Help text, deterministic text/JSON renderers, and GitHub Actions summary/annotation formatters.
 */

import type { GateAttestationBundle } from "../core/attestation";
import type { CheckPackV1 } from "../core/check-pack";
import { toSafeErrorSummary } from "../core/errors";

export const CLI_VERSION = "2.0.0";

export const CLI_HELP_TEXT = `gates (v${CLI_VERSION}) — Zero-SaaS Composable Gates v2 CLI

Usage:
  gates <command> [options]

Commands:
  eval                 Evaluate check packs and/or gates.yaml policy and emit gate-attestation@2
  packs                List built-in check packs and their checks
  verify-attestation   Verify content-addressed digests on a gate-attestation@2 JSON file

Global options:
  --help, -h           Show help
  --version, -v, -V    Show CLI version`;

export const EVAL_HELP_TEXT = `Usage: gates eval [options]

Options:
  --pack <ref>                 Built-in pack (e.g. launch-readiness@1) or local check-pack@1 file (repeatable)
  --policy <file>              Path to gates-policy@2 YAML/JSON file (default: gates.yaml when present)
  --cwd <dir>                  Repository directory to evaluate (default: current directory)
  --check <id>                 Filter evaluation to specific check ID(s) (repeatable)
  --base <ref>                 Git base ref for path-rule diff matching
  --head <ref>                 Git head ref (default: HEAD)
  --file <path>                Explicit changed file path for rule matching (repeatable)
  --label <name>               Pull request label(s), comma-separated or repeatable
  --surface <name>             Surface tag(s), comma-separated or repeatable
  --actor <name>               Actor identity recorded in attestations
  --onboarding-url <url>       URL for launch-readiness/zero-flag-onboarding HTTP smoke probe
  --mandate-proof <file>       Path to mandate-proof@1 or MandateStamp JSON file
  --waiver-proof <file>        Path to Mandate proof waiving a failed check
  --issue <key>                Issue key for stored gate-receipt checks (defaults to PR/branch key)
  --receipts <path>            Local JSON file or directory of stored gate receipts
  --receipt-store <url>        Base URL of a gates-contract/v1 receipt store (reads bearer from env)
  --out <file>                 Write canonical gate-attestation@2 JSON bundle to file
  --format <text|json|github>  Output format (default: text)
  --json                       Shorthand for --format json
  --github-step-summary <path> Append Markdown summary table to GitHub Actions step summary
  --github-output <path>       Write verdict, attestations_path, and attestations_sha outputs
  --help, -h                   Show eval help`;

export const PACKS_HELP_TEXT = `Usage: gates packs [--json] [--help]

List all built-in check packs and their check definitions.`;

export const VERIFY_HELP_TEXT = `Usage: gates verify-attestation <file> [--json] [--help]

Recompute and verify evidence_sha, attestation_sha, and bundle_sha on a gate-attestation@2 file.`;

export function formatBundleText(bundle: GateAttestationBundle): string {
  const lines: Array<string> = [
    `gates eval: ${bundle.verdict.toUpperCase()} (${bundle.attestations.length} check(s), subject=${bundle.subject_sha.slice(0, 12)}, bundle=${bundle.bundle_sha.slice(0, 12)})`,
  ];
  for (const att of bundle.attestations) {
    const tag = att.verdict === "pass" ? "PASS" : att.verdict === "waived" ? "WAIVED" : "FAIL";
    lines.push(`  [${tag}] ${att.check_id} (${att.pack}) — ${att.evidence.summary}`);
    for (const d of att.evidence.diagnostics ?? []) {
      const loc = d.path !== undefined ? `${d.path}${d.line !== undefined ? `:${d.line}` : ""}: ` : "";
      lines.push(`         - [${d.code}] ${loc}${d.message}`);
    }
  }
  return lines.join("\n");
}

export function formatBundleGithubAnnotations(bundle: GateAttestationBundle): string {
  const lines: Array<string> = [formatBundleText(bundle)];
  for (const att of bundle.attestations) {
    if (att.verdict !== "fail") continue;
    const diags = att.evidence.diagnostics ?? [];
    if (diags.length === 0) {
      lines.push(`::error title=${att.check_id}::${att.evidence.summary}`);
      continue;
    }
    for (const d of diags) {
      const props: Array<string> = [`title=${att.check_id}`];
      if (d.path !== undefined) props.push(`file=${d.path}`);
      if (d.line !== undefined) props.push(`line=${d.line}`);
      lines.push(`::error ${props.join(",")}::[${d.code}] ${d.message}`);
    }
  }
  return lines.join("\n");
}

export function formatGithubStepSummary(bundle: GateAttestationBundle): string {
  const lines: Array<string> = [
    `## Composable Gates v2 — ${bundle.verdict === "pass" ? "PASS" : "FAIL"}`,
    "",
    `- Subject: \`${bundle.subject_sha.slice(0, 12)}\``,
    `- Bundle SHA: \`${bundle.bundle_sha.slice(0, 12)}\``,
    ...(bundle.policy_sha !== undefined ? [`- Policy SHA: \`${bundle.policy_sha.slice(0, 12)}\``] : []),
    "",
    "| Check | Pack | Verdict | Summary | Attestation SHA |",
    "|---|---|---|---|---|",
  ];
  for (const att of bundle.attestations) {
    const summary = att.evidence.summary.replaceAll("|", "\\|").replaceAll("\n", " ");
    lines.push(
      `| \`${att.check_id}\` | \`${att.pack}\` | **${att.verdict}** | ${summary} | \`${att.attestation_sha.slice(0, 12)}\` |`,
    );
  }
  lines.push("");
  return lines.join("\n");
}

export function formatPacksText(packs: ReadonlyArray<CheckPackV1>): string {
  const lines: Array<string> = [];
  for (const pack of packs) {
    lines.push(`${pack.pack}${pack.description ? ` — ${pack.description}` : ""}`);
    for (const check of pack.checks) {
      lines.push(`  - ${check.id} (${check.kind})${check.description ? `: ${check.description}` : ""}`);
    }
  }
  return lines.join("\n");
}

export function formatCliError(error: unknown, asJson: boolean): string {
  const safe = toSafeErrorSummary(error);
  if (asJson) return JSON.stringify({ error: safe }, null, 2);
  return `error [${safe.code}]: ${safe.message}`;
}
