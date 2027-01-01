/**
 * Help text, deterministic text/JSON renderers, GitHub Actions summary/annotation
 * formatters, and Linear Reviews `linear:extension` v1 PR comment renderers.
 */

import { HOSTED_HELP_TEXT } from "./args-hosted";
import type { GateAttestationBundle } from "../core/attestation";
import type { CheckPackV1 } from "../core/check-pack";
import { GatesError, toSafeErrorSummary } from "../core/errors";
import {
  attestationsToRiskScore,
  formatLinearExtension,
  LINEAR_EXTENSION_VERSION,
  validateLinearExtension,
  type LinearAgentId,
  type LinearExtensionPlugin,
  type LinearExtensionV1,
} from "../core/linear-extension";

export const CLI_VERSION = "2.0.0";

export const CLI_HELP_TEXT = `gates (v${CLI_VERSION}) — Zero-SaaS Composable Gates v2 CLI

Usage:
  gates <command> [options]

Commands:
  eval                 Evaluate check packs and/or gates.yaml policy and emit gate-attestation@2
  plan                 Report which checks a run would skip or run, without running them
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
  --base <ref>                 Git base ref: its policy and packs judge the change, and path rules match the diff from it
  --head <ref>                 Git head ref (default: HEAD)
  --file <path>                Explicit changed file path for rule matching (repeatable)
  --label <name>               Pull request label(s), comma-separated or repeatable
  --surface <name>             Surface tag(s), comma-separated or repeatable
  --actor <name>               Actor identity recorded in attestations
  --onboarding-url <url>       URL for launch-readiness/zero-flag-onboarding HTTP smoke probe
  --mandate-proof <file>       Path to mandate-proof@1 or MandateStamp JSON file
  --waiver-proof <file>        Path to a Mandate waiving one failed check (needs --base)
  --issue <key>                Issue key for stored gate-receipt checks (defaults to PR/branch key)
  --receipts <path>            Local JSON file or directory of stored gate receipts
  --receipt-store <url>        Base URL of a gates-contract/v1 receipt store (reads bearer from env)
  --out <file>                 Write canonical gate-attestation@2 JSON bundle to file
  --pr-comment <file>          Write Markdown summary table + linear:extension v1 block to file
  --linear-extension           Append linear:extension v1 HTML comment block to text/github/summary output
  --agent <name>               Agent ID (claude|codex|linear|pi|opencode or custom) for onBehalfOf attribution
  --model <name>               Model identifier (<= 200 chars) for onBehalfOf attribution (requires --agent)
  --format <text|json|github|pr-comment>  Output format (default: text)
  --json                       Shorthand for --format json
  --github-step-summary <path> Append Markdown summary table to GitHub Actions step summary
  --github-output <path>       Write verdict, attestations_path, attestations_sha, and pr_comment_path outputs
  --skip-attested <path>       Skip checks a signed record covers (needs --base and accept_attestation)
  --sign-key <file|ephemeral>  Sign shell checks with inputs; --out then holds gate-attestation-bundle@3
  --sign-proof <file>          mandate-proof@1 delegating to the key (default: GitHub Actions OIDC)
  --sign-tier <tier-b|tier-c>  Tier the Mandate grants (default: tier-c)
${HOSTED_HELP_TEXT}
  --help, -h                   Show eval help`;

export const PACKS_HELP_TEXT = `Usage: gates packs [--json] [--help]

List all built-in check packs and their check definitions.`;

export const VERIFY_HELP_TEXT = `Usage: gates verify-attestation <file> [--json] [--help]

Recompute and verify evidence_sha, attestation_sha, and bundle_sha on a gate-attestation@2 or @3 file.
Signers are not verified here: gates eval --skip-attested does that against pinned keys.`;

export interface FormatLinearPrCommentOptions {
  readonly agent?: LinearAgentId;
  readonly model?: string;
  readonly visible?: boolean;
  readonly override?: boolean;
  readonly sha?: string;
  readonly userImpact?: "U0" | "U1" | "U2" | "U3";
}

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

/** Build a validated `LinearExtensionV1` payload (`riskScore` + optional `onBehalfOf`) from a `GateAttestationBundle`. */
export function buildLinearExtensionFromBundle(
  bundle: GateAttestationBundle,
  options?: FormatLinearPrCommentOptions,
): LinearExtensionV1 {
  if (options?.model !== undefined && options.agent === undefined) {
    throw new GatesError("invalid_arguments", "model requires agent for linear:extension onBehalfOf attribution");
  }
  const plugins: Array<LinearExtensionPlugin> = [];
  if (options?.agent !== undefined) {
    plugins.push({
      plugin: "onBehalfOf",
      agent: options.agent,
      ...(options.model !== undefined ? { model: options.model } : {}),
    });
  }
  plugins.push(
    attestationsToRiskScore(bundle, {
      ...(options?.override !== undefined ? { override: options.override } : {}),
      ...(options?.sha !== undefined ? { sha: options.sha } : {}),
      ...(options?.userImpact !== undefined ? { userImpact: options.userImpact } : {}),
    }),
  );
  return validateLinearExtension({
    version: LINEAR_EXTENSION_VERSION,
    ...(options?.visible !== undefined ? { visible: options.visible } : {}),
    plugins,
  });
}

/** Render a complete GitHub PR comment pairing the Markdown summary table with the `linear:extension` v1 HTML comment block. */
export function formatGithubPrComment(
  bundle: GateAttestationBundle,
  options?: FormatLinearPrCommentOptions,
): string {
  const summary = formatGithubStepSummary(bundle);
  const extension = formatLinearExtension(buildLinearExtensionFromBundle(bundle, options));
  return `${summary}\n${extension}\n`;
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
