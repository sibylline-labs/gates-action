/**
 * Strict CLI argument parser for `gates` (`eval`, `plan`, `packs`, `verify-attestation`).
 */

import { GatesError } from "../core/errors";
import { splitFlag, takeValue } from "./args-flags";
import { HOSTED_VALUE_FLAGS, type HostedCliArgs } from "./args-hosted";
import { parsePlanArgs, type PlanCliArgs } from "./args-plan";

export type EvalOutputFormat = "text" | "json" | "github" | "pr-comment";

export interface EvalCliArgs extends HostedCliArgs {
  readonly command: "eval";
  readonly cwd: string;
  readonly packs: ReadonlyArray<string>;
  readonly policyPath?: string;
  readonly checks: ReadonlyArray<string>;
  readonly baseRef?: string;
  readonly headRef?: string;
  readonly files?: ReadonlyArray<string>;
  readonly labels: ReadonlyArray<string>;
  readonly surfaces: ReadonlyArray<string>;
  readonly actor?: string;
  readonly onboardingUrl?: string;
  readonly mandateProofPath?: string;
  readonly waiverProofPath?: string;
  readonly issue?: string;
  readonly receiptsPath?: string;
  readonly receiptStoreUrl?: string;
  readonly outPath?: string;
  readonly prCommentPath?: string;
  readonly linearExtension?: boolean;
  readonly agent?: string;
  readonly model?: string;
  readonly format: EvalOutputFormat;
  readonly githubStepSummary?: string;
  readonly githubOutput?: string;
  readonly skipAttested?: string;
  readonly signKey?: string;
  readonly signProof?: string;
  readonly signTier?: "tier-b" | "tier-c";
  readonly help: boolean;
}

export interface PacksCliArgs {
  readonly command: "packs";
  readonly json: boolean;
  readonly help: boolean;
}

export interface VerifyAttestationCliArgs {
  readonly command: "verify-attestation";
  readonly file?: string;
  readonly json: boolean;
  readonly help: boolean;
}

export type ParsedGatesArgs =
  | { readonly command: "help" }
  | { readonly command: "version" }
  | EvalCliArgs
  | PlanCliArgs
  | PacksCliArgs
  | VerifyAttestationCliArgs;

function parseEvalArgs(argv: ReadonlyArray<string>, defaultCwd: string): EvalCliArgs {
  let cwd = defaultCwd;
  const packs: Array<string> = [];
  let policyPath: string | undefined;
  const checks: Array<string> = [];
  let baseRef: string | undefined;
  let headRef: string | undefined;
  let files: Array<string> | undefined;
  const labels: Array<string> = [];
  const surfaces: Array<string> = [];
  let actor: string | undefined;
  let onboardingUrl: string | undefined;
  let mandateProofPath: string | undefined;
  let waiverProofPath: string | undefined;
  let issue: string | undefined;
  let receiptsPath: string | undefined;
  let receiptStoreUrl: string | undefined;
  let outPath: string | undefined;
  let prCommentPath: string | undefined;
  let linearExtension = false;
  let agent: string | undefined;
  let model: string | undefined;
  let format: EvalOutputFormat = "text";
  let githubStepSummary: string | undefined;
  let githubOutput: string | undefined;
  const attested: { -readonly [K in "skipAttested" | "signKey" | "signProof" | "signTier"]?: EvalCliArgs[K] } = {};
  const hosted: { -readonly [K in keyof HostedCliArgs]: HostedCliArgs[K] } = {};

  let i = 0;
  const readVal = (flag: string, inline?: string): string => {
    const r = takeValue(argv, i, flag, inline);
    i = r.nextIndex;
    return r.value;
  };

  for (; i < argv.length; i++) {
    const { flag, inline } = splitFlag(argv[i]!);
    if (flag === "--help" || flag === "-h") {
      return { command: "eval", cwd, packs, checks, labels, surfaces, format, help: true };
    }
    switch (flag) {
      case "--pack":
        packs.push(readVal(flag, inline));
        break;
      case "--policy":
        policyPath = readVal(flag, inline);
        break;
      case "--cwd":
        cwd = readVal(flag, inline);
        break;
      case "--check":
        checks.push(readVal(flag, inline));
        break;
      case "--base":
        baseRef = readVal(flag, inline);
        break;
      case "--head":
        headRef = readVal(flag, inline);
        break;
      case "--file":
        files ??= [];
        files.push(readVal(flag, inline));
        break;
      case "--label":
        labels.push(...readVal(flag, inline).split(",").map((s) => s.trim()).filter(Boolean));
        break;
      case "--surface":
        surfaces.push(...readVal(flag, inline).split(",").map((s) => s.trim()).filter(Boolean));
        break;
      case "--actor":
        actor = readVal(flag, inline);
        break;
      case "--onboarding-url":
        onboardingUrl = readVal(flag, inline);
        break;
      case "--mandate-proof":
        mandateProofPath = readVal(flag, inline);
        break;
      case "--waiver-proof":
        waiverProofPath = readVal(flag, inline);
        break;
      case "--issue":
        issue = readVal(flag, inline);
        break;
      case "--receipts":
        receiptsPath = readVal(flag, inline);
        break;
      case "--receipt-store":
        receiptStoreUrl = readVal(flag, inline);
        break;
      case "--out":
        outPath = readVal(flag, inline);
        break;
      case "--pr-comment":
        prCommentPath = readVal(flag, inline);
        break;
      case "--linear-extension":
        if (inline !== undefined) throw new GatesError("invalid_arguments", "Flag --linear-extension takes no value");
        linearExtension = true;
        break;
      case "--agent":
        agent = readVal(flag, inline);
        break;
      case "--model":
        model = readVal(flag, inline);
        break;
      case "--format": {
        const val = readVal(flag, inline);
        if (val !== "text" && val !== "json" && val !== "github" && val !== "pr-comment") {
          throw new GatesError("invalid_arguments", `Invalid --format "${val}" (expected text, json, github, or pr-comment)`);
        }
        format = val;
        break;
      }
      case "--json":
        format = "json";
        break;
      case "--github-step-summary":
        githubStepSummary = readVal(flag, inline);
        break;
      case "--github-output":
        githubOutput = readVal(flag, inline);
        break;
      case "--skip-attested":
        attested.skipAttested = readVal(flag, inline);
        break;
      case "--sign-key":
        attested.signKey = readVal(flag, inline);
        break;
      case "--sign-proof":
        attested.signProof = readVal(flag, inline);
        break;
      case "--sign-tier": {
        const tier = readVal(flag, inline);
        if (tier !== "tier-b" && tier !== "tier-c") throw new GatesError("invalid_arguments", "--sign-tier must be tier-b or tier-c");
        attested.signTier = tier;
        break;
      }
      case "--require-cache":
        if (inline !== undefined) throw new GatesError("invalid_arguments", "Flag --require-cache takes no value");
        hosted.requireCache = true;
        break;
      default: {
        const key = HOSTED_VALUE_FLAGS[flag];
        if (key === undefined) throw new GatesError("invalid_arguments", `Unknown flag or positional argument: ${flag}`);
        hosted[key] = readVal(flag, inline);
      }
    }
  }

  if (attested.signKey === undefined && (attested.signProof !== undefined || attested.signTier !== undefined)) {
    throw new GatesError("invalid_arguments", "Flags --sign-proof and --sign-tier require --sign-key");
  }
  if (model !== undefined && agent === undefined) {
    throw new GatesError("invalid_arguments", "Flag --model requires --agent");
  }

  return {
    command: "eval",
    cwd,
    packs,
    checks,
    labels,
    surfaces,
    format,
    help: false,
    ...(policyPath !== undefined ? { policyPath } : {}),
    ...(baseRef !== undefined ? { baseRef } : {}),
    ...(headRef !== undefined ? { headRef } : {}),
    ...(files !== undefined ? { files } : {}),
    ...(actor !== undefined ? { actor } : {}),
    ...(onboardingUrl !== undefined ? { onboardingUrl } : {}),
    ...(mandateProofPath !== undefined ? { mandateProofPath } : {}),
    ...(waiverProofPath !== undefined ? { waiverProofPath } : {}),
    ...(issue !== undefined ? { issue } : {}),
    ...(receiptsPath !== undefined ? { receiptsPath } : {}),
    ...(receiptStoreUrl !== undefined ? { receiptStoreUrl } : {}),
    ...(outPath !== undefined ? { outPath } : {}),
    ...(prCommentPath !== undefined ? { prCommentPath } : {}),
    ...(linearExtension ? { linearExtension } : {}),
    ...(agent !== undefined ? { agent } : {}),
    ...(model !== undefined ? { model } : {}),
    ...(githubStepSummary !== undefined ? { githubStepSummary } : {}),
    ...(githubOutput !== undefined ? { githubOutput } : {}),
    ...attested,
    ...hosted,
  };
}

export function parseGatesArgs(argv: ReadonlyArray<string>, defaultCwd: string): ParsedGatesArgs {
  const [sub, ...rest] = argv;
  if (sub === undefined || sub === "help" || sub === "--help" || sub === "-h") {
    return { command: "help" };
  }
  if (sub === "version" || sub === "--version" || sub === "-v" || sub === "-V") {
    return { command: "version" };
  }
  if (sub === "eval") return parseEvalArgs(rest, defaultCwd);
  if (sub === "plan") return parsePlanArgs(rest, defaultCwd);
  if (sub === "packs") {
    let json = false;
    let help = false;
    for (const arg of rest) {
      if (arg === "--help" || arg === "-h") help = true;
      else if (arg === "--json") json = true;
      else throw new GatesError("invalid_arguments", `Unknown flag for packs: ${arg}`);
    }
    return { command: "packs", json, help };
  }
  if (sub === "verify-attestation") {
    let json = false;
    let help = false;
    let file: string | undefined;
    for (const arg of rest) {
      if (arg === "--help" || arg === "-h") help = true;
      else if (arg === "--json") json = true;
      else if (arg.startsWith("-")) throw new GatesError("invalid_arguments", `Unknown flag for verify-attestation: ${arg}`);
      else if (file === undefined) file = arg;
      else throw new GatesError("invalid_arguments", `Unexpected extra positional argument: ${arg}`);
    }
    return { command: "verify-attestation", json, help, ...(file !== undefined ? { file } : {}) };
  }
  throw new GatesError("invalid_arguments", `Unknown command "${sub}". Run "gates --help" for usage.`);
}
