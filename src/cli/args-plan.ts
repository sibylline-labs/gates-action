/** Argument parser for `gates plan`. */

import { GatesError } from "../core/errors";
import { splitFlag, takeValue } from "./args-flags";
import { HOSTED_VALUE_FLAGS, type HostedCliArgs } from "./args-hosted";

export type PlanOutputFormat = "text" | "json" | "github-matrix";

export interface PlanCliArgs extends HostedCliArgs {
  readonly command: "plan";
  readonly cwd: string;
  readonly packs: ReadonlyArray<string>;
  readonly policyPath?: string;
  readonly checks: ReadonlyArray<string>;
  readonly baseRef?: string;
  readonly headRef?: string;
  readonly files?: ReadonlyArray<string>;
  readonly labels: ReadonlyArray<string>;
  readonly surfaces: ReadonlyArray<string>;
  readonly skipAttested?: string;
  readonly format: PlanOutputFormat;
  readonly explain: boolean;
  readonly githubStepSummary?: string;
  readonly githubOutput?: string;
  readonly help: boolean;
}

export function parsePlanArgs(argv: ReadonlyArray<string>, defaultCwd: string): PlanCliArgs {
  const single: Record<string, string> = {};
  const many: Record<"--pack" | "--check" | "--file" | "--label" | "--surface", Array<string>> = {
    "--pack": [],
    "--check": [],
    "--file": [],
    "--label": [],
    "--surface": [],
  };
  const singles = new Set(["--cwd", "--policy", "--base", "--head", "--skip-attested", "--format", "--github-step-summary", "--github-output", ...Object.keys(HOSTED_VALUE_FLAGS)]);
  let explain = false;
  let help = false;
  let requireCache = false;
  for (let i = 0; i < argv.length; i++) {
    const { flag, inline } = splitFlag(argv[i]!);
    if (flag === "--help" || flag === "-h") help = true;
    else if (flag === "--explain" && inline === undefined) explain = true;
    else if (flag === "--require-cache" && inline === undefined) requireCache = true;
    else if (flag === "--json" && inline === undefined) single["--format"] = "json";
    else if (singles.has(flag) || Object.hasOwn(many, flag)) {
      const { value, nextIndex } = takeValue(argv, i, flag, inline);
      i = nextIndex;
      if (singles.has(flag)) single[flag] = value;
      else if (flag === "--label" || flag === "--surface") many[flag].push(...value.split(",").map((s) => s.trim()).filter(Boolean));
      else many[flag as "--pack"].push(value);
    } else {
      throw new GatesError("invalid_arguments", `Unknown flag or positional argument for plan: ${flag}`);
    }
  }
  const format = single["--format"] ?? "text";
  if (format !== "text" && format !== "json" && format !== "github-matrix") {
    throw new GatesError("invalid_arguments", `Invalid --format "${format}" (expected text, json, or github-matrix)`);
  }
  const optional = <K extends string>(key: K, flag: string): Partial<Record<K, string>> =>
    single[flag] === undefined ? {} : ({ [key]: single[flag] } as Record<K, string>);
  return {
    command: "plan",
    cwd: single["--cwd"] ?? defaultCwd,
    packs: many["--pack"],
    checks: many["--check"],
    labels: many["--label"],
    surfaces: many["--surface"],
    ...(many["--file"].length > 0 ? { files: many["--file"] } : {}),
    ...optional("policyPath", "--policy"),
    ...optional("baseRef", "--base"),
    ...optional("headRef", "--head"),
    ...optional("skipAttested", "--skip-attested"),
    ...optional("githubStepSummary", "--github-step-summary"),
    ...optional("githubOutput", "--github-output"),
    ...Object.fromEntries(Object.entries(HOSTED_VALUE_FLAGS).flatMap(([flag, key]) => Object.entries(optional(key, flag)))),
    ...(requireCache ? { requireCache } : {}),
    format,
    explain,
    help,
  };
}
