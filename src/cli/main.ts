/**
 * Thin `gates` CLI router (`eval`, `packs`, `verify-attestation`).
 */

import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import {
  buildAttestationBundle,
  GATE_ATTESTATION_BUNDLE_SCHEMA,
  verifyAttestationIntegrity,
  type GateAttestationBundle,
} from "../core/attestation";
import { GatesError, isGatesError } from "../core/errors";
import { formatLinearExtension } from "../core/linear-extension";
import { listBuiltinPacks } from "../packs/index";
import { evaluateGates } from "../runner/evaluate";
import { parseGatesArgs } from "./args";
import {
  buildLinearExtensionFromBundle,
  CLI_HELP_TEXT,
  CLI_VERSION,
  EVAL_HELP_TEXT,
  formatBundleGithubAnnotations,
  formatBundleText,
  formatCliError,
  formatGithubPrComment,
  formatGithubStepSummary,
  formatPacksText,
  PACKS_HELP_TEXT,
  VERIFY_HELP_TEXT,
} from "./format";

export interface CliIo {
  readonly stdout: (line: string) => void;
  readonly stderr: (line: string) => void;
  readonly cwd?: string;
  readonly env?: Readonly<Record<string, string | undefined>>;
}

const DEFAULT_IO: CliIo = {
  stdout: (line) => process.stdout.write(`${line}\n`),
  stderr: (line) => process.stderr.write(`${line}\n`),
};

async function verifyAttestationFile(filePath: string): Promise<{ ok: boolean; count: number; detail: string }> {
  if (!existsSync(filePath)) {
    return { ok: false, count: 0, detail: `File not found: ${filePath}` };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(filePath, "utf8")) as unknown;
  } catch {
    return { ok: false, count: 0, detail: "Invalid JSON document" };
  }
  if (typeof raw === "object" && raw !== null && !Array.isArray(raw) && (raw as Record<string, unknown>).schema === GATE_ATTESTATION_BUNDLE_SCHEMA) {
    const bundle = raw as GateAttestationBundle;
    if (!Array.isArray(bundle.attestations)) return { ok: false, count: 0, detail: "Bundle attestations must be an array" };
    for (const att of bundle.attestations) {
      const check = await verifyAttestationIntegrity(att);
      if (!check.ok) return { ok: false, count: bundle.attestations.length, detail: `${att.check_id ?? "unknown"}: ${check.detail}` };
    }
    const recomputed = await buildAttestationBundle({
      subject_sha: bundle.subject_sha,
      ...(bundle.policy_sha !== undefined ? { policy_sha: bundle.policy_sha } : {}),
      attestations: bundle.attestations,
    });
    if (recomputed.bundle_sha !== bundle.bundle_sha) {
      return { ok: false, count: bundle.attestations.length, detail: "bundle_sha does not match canonical bundle digest" };
    }
    return { ok: true, count: bundle.attestations.length, detail: `Verified bundle (${bundle.attestations.length} attestation(s), sha=${bundle.bundle_sha.slice(0, 12)})` };
  }

  const single = await verifyAttestationIntegrity(raw);
  if (!single.ok) return { ok: false, count: 1, detail: single.detail };
  return { ok: true, count: 1, detail: `Verified gate-attestation@2 (sha=${single.attestation_sha.slice(0, 12)})` };
}

export async function runCli(argv: ReadonlyArray<string>, io: CliIo = DEFAULT_IO): Promise<number> {
  const jsonMode = argv.includes("--json") || argv.includes("--format=json");
  const cwd = io.cwd ?? process.cwd();
  const env = io.env ?? process.env;

  try {
    const parsed = parseGatesArgs(argv, cwd);

    if (parsed.command === "help") {
      io.stdout(CLI_HELP_TEXT);
      return 0;
    }
    if (parsed.command === "version") {
      io.stdout(`gates ${CLI_VERSION}`);
      return 0;
    }
    if (parsed.command === "packs") {
      if (parsed.help) {
        io.stdout(PACKS_HELP_TEXT);
        return 0;
      }
      const packs = listBuiltinPacks();
      io.stdout(parsed.json ? JSON.stringify(packs, null, 2) : formatPacksText(packs));
      return 0;
    }
    if (parsed.command === "verify-attestation") {
      if (parsed.help) {
        io.stdout(VERIFY_HELP_TEXT);
        return 0;
      }
      if (parsed.file === undefined) {
        throw new GatesError("invalid_arguments", "verify-attestation requires <file>");
      }
      const result = await verifyAttestationFile(resolve(cwd, parsed.file));
      io.stdout(parsed.json ? JSON.stringify(result, null, 2) : `${result.ok ? "PASS" : "FAIL"}  ${result.detail}`);
      return result.ok ? 0 : 1;
    }

    // eval command
    if (parsed.help) {
      io.stdout(EVAL_HELP_TEXT);
      return 0;
    }

    let policyPath = parsed.policyPath;
    if (policyPath === undefined && parsed.packs.length === 0) {
      const defaultPolicy = resolve(parsed.cwd, "gates.yaml");
      if (existsSync(defaultPolicy)) policyPath = "gates.yaml";
    }

    const bundle = await evaluateGates({
      cwd: parsed.cwd,
      packs: parsed.packs,
      checkFilter: parsed.checks,
      labels: parsed.labels,
      surfaces: parsed.surfaces,
      env,
      ...(policyPath !== undefined ? { policyPath } : {}),
      ...(parsed.baseRef !== undefined ? { baseRef: parsed.baseRef } : {}),
      ...(parsed.headRef !== undefined ? { headRef: parsed.headRef } : {}),
      ...(parsed.files !== undefined ? { changedFiles: parsed.files } : {}),
      ...(parsed.actor !== undefined ? { actor: parsed.actor } : {}),
      ...(parsed.onboardingUrl !== undefined ? { onboardingUrl: parsed.onboardingUrl } : {}),
      ...(parsed.mandateProofPath !== undefined ? { mandateProofPath: parsed.mandateProofPath } : {}),
      ...(parsed.waiverProofPath !== undefined ? { waiverProofPath: parsed.waiverProofPath } : {}),
      ...(parsed.issue !== undefined ? { issue: parsed.issue } : {}),
      ...(parsed.receiptsPath !== undefined ? { receiptsPath: parsed.receiptsPath } : {}),
      ...(parsed.receiptStoreUrl !== undefined ? { receiptStoreUrl: parsed.receiptStoreUrl } : {}),
    });

    const needsLinearExt =
      Boolean(parsed.linearExtension) ||
      parsed.prCommentPath !== undefined ||
      parsed.format === "pr-comment" ||
      parsed.agent !== undefined;

    const linearOpts = {
      ...(parsed.agent !== undefined ? { agent: parsed.agent } : {}),
      ...(parsed.model !== undefined ? { model: parsed.model } : {}),
    };
    const extensionBlock = needsLinearExt ? formatLinearExtension(buildLinearExtensionFromBundle(bundle, linearOpts)) : undefined;
    const prCommentBody = needsLinearExt ? formatGithubPrComment(bundle, linearOpts) : undefined;

    const jsonText = `${JSON.stringify(bundle, null, 2)}\n`;
    if (parsed.outPath !== undefined) {
      const absOut = resolve(cwd, parsed.outPath);
      mkdirSync(dirname(absOut), { recursive: true });
      writeFileSync(absOut, jsonText, "utf8");
    }
    if (parsed.prCommentPath !== undefined && prCommentBody !== undefined) {
      const absComment = resolve(cwd, parsed.prCommentPath);
      mkdirSync(dirname(absComment), { recursive: true });
      writeFileSync(absComment, prCommentBody, "utf8");
    }
    if (parsed.githubStepSummary !== undefined && parsed.githubStepSummary.length > 0) {
      const summaryText = parsed.linearExtension && prCommentBody !== undefined ? prCommentBody : formatGithubStepSummary(bundle);
      appendFileSync(parsed.githubStepSummary, summaryText, "utf8");
    }
    if (parsed.githubOutput !== undefined && parsed.githubOutput.length > 0) {
      const lines = [
        `verdict=${bundle.verdict}`,
        `attestations_sha=${bundle.bundle_sha}`,
        `attestations_path=${parsed.outPath ?? ""}`,
        `pr_comment_path=${parsed.prCommentPath ?? ""}`,
      ];
      appendFileSync(parsed.githubOutput, `${lines.join("\n")}\n`, "utf8");
    }

    if (parsed.format === "json") {
      io.stdout(jsonText.trimEnd());
    } else if (parsed.format === "pr-comment") {
      io.stdout(prCommentBody!.trimEnd());
    } else if (parsed.format === "github") {
      const text = formatBundleGithubAnnotations(bundle);
      io.stdout(parsed.linearExtension && extensionBlock !== undefined ? `${text}\n${extensionBlock}` : text);
    } else {
      const text = formatBundleText(bundle);
      io.stdout(parsed.linearExtension && extensionBlock !== undefined ? `${text}\n${extensionBlock}` : text);
    }
    return bundle.verdict === "pass" ? 0 : 1;
  } catch (err) {
    io.stderr(formatCliError(err, jsonMode));
    return isGatesError(err) ? err.exitCode : 1;
  }
}
