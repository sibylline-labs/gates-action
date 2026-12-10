/**
 * Strict CLI argument parser for `gates` (`eval`, `packs`, `verify-attestation`).
 */

import { GatesError } from "../core/errors";

export interface EvalCliArgs {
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
  readonly format: "text" | "json" | "github";
  readonly githubStepSummary?: string;
  readonly githubOutput?: string;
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
  | PacksCliArgs
  | VerifyAttestationCliArgs;

function takeValue(argv: ReadonlyArray<string>, index: number, flag: string, inlineVal?: string): { value: string; nextIndex: number } {
  if (inlineVal !== undefined) return { value: inlineVal, nextIndex: index };
  const next = argv[index + 1];
  if (next === undefined || next.startsWith("--")) {
    throw new GatesError("invalid_arguments", `Flag ${flag} requires a value`);
  }
  return { value: next, nextIndex: index + 1 };
}

function splitFlag(raw: string): { flag: string; inline?: string } {
  if (!raw.startsWith("--")) return { flag: raw };
  const eq = raw.indexOf("=");
  if (eq === -1) return { flag: raw };
  return { flag: raw.slice(0, eq), inline: raw.slice(eq + 1) };
}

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
  let format: "text" | "json" | "github" = "text";
  let githubStepSummary: string | undefined;
  let githubOutput: string | undefined;

  for (let i = 0; i < argv.length; i++) {
    const { flag, inline } = splitFlag(argv[i]!);
    if (flag === "--help" || flag === "-h") {
      return { command: "eval", cwd, packs, checks, labels, surfaces, format, help: true };
    }
    switch (flag) {
      case "--pack": {
        const r = takeValue(argv, i, flag, inline);
        packs.push(r.value);
        i = r.nextIndex;
        break;
      }
      case "--policy": {
        const r = takeValue(argv, i, flag, inline);
        policyPath = r.value;
        i = r.nextIndex;
        break;
      }
      case "--cwd": {
        const r = takeValue(argv, i, flag, inline);
        cwd = r.value;
        i = r.nextIndex;
        break;
      }
      case "--check": {
        const r = takeValue(argv, i, flag, inline);
        checks.push(r.value);
        i = r.nextIndex;
        break;
      }
      case "--base": {
        const r = takeValue(argv, i, flag, inline);
        baseRef = r.value;
        i = r.nextIndex;
        break;
      }
      case "--head": {
        const r = takeValue(argv, i, flag, inline);
        headRef = r.value;
        i = r.nextIndex;
        break;
      }
      case "--file": {
        const r = takeValue(argv, i, flag, inline);
        files ??= [];
        files.push(r.value);
        i = r.nextIndex;
        break;
      }
      case "--label": {
        const r = takeValue(argv, i, flag, inline);
        labels.push(...r.value.split(",").map((s) => s.trim()).filter(Boolean));
        i = r.nextIndex;
        break;
      }
      case "--surface": {
        const r = takeValue(argv, i, flag, inline);
        surfaces.push(...r.value.split(",").map((s) => s.trim()).filter(Boolean));
        i = r.nextIndex;
        break;
      }
      case "--actor": {
        const r = takeValue(argv, i, flag, inline);
        actor = r.value;
        i = r.nextIndex;
        break;
      }
      case "--onboarding-url": {
        const r = takeValue(argv, i, flag, inline);
        onboardingUrl = r.value;
        i = r.nextIndex;
        break;
      }
      case "--mandate-proof": {
        const r = takeValue(argv, i, flag, inline);
        mandateProofPath = r.value;
        i = r.nextIndex;
        break;
      }
      case "--waiver-proof": {
        const r = takeValue(argv, i, flag, inline);
        waiverProofPath = r.value;
        i = r.nextIndex;
        break;
      }
      case "--issue": {
        const r = takeValue(argv, i, flag, inline);
        issue = r.value;
        i = r.nextIndex;
        break;
      }
      case "--receipts": {
        const r = takeValue(argv, i, flag, inline);
        receiptsPath = r.value;
        i = r.nextIndex;
        break;
      }
      case "--receipt-store": {
        const r = takeValue(argv, i, flag, inline);
        receiptStoreUrl = r.value;
        i = r.nextIndex;
        break;
      }
      case "--out": {
        const r = takeValue(argv, i, flag, inline);
        outPath = r.value;
        i = r.nextIndex;
        break;
      }
      case "--format": {
        const r = takeValue(argv, i, flag, inline);
        if (r.value !== "text" && r.value !== "json" && r.value !== "github") {
          throw new GatesError("invalid_arguments", `Invalid --format "${r.value}" (expected text, json, or github)`);
        }
        format = r.value;
        i = r.nextIndex;
        break;
      }
      case "--json":
        format = "json";
        break;
      case "--github-step-summary": {
        const r = takeValue(argv, i, flag, inline);
        githubStepSummary = r.value;
        i = r.nextIndex;
        break;
      }
      case "--github-output": {
        const r = takeValue(argv, i, flag, inline);
        githubOutput = r.value;
        i = r.nextIndex;
        break;
      }
      default:
        throw new GatesError("invalid_arguments", `Unknown flag or positional argument: ${flag}`);
    }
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
    ...(githubStepSummary !== undefined ? { githubStepSummary } : {}),
    ...(githubOutput !== undefined ? { githubOutput } : {}),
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
