/**
 * What a run requires: the policy and packs (from the base ref when one is given), the git context
 * and the matched checks. `eval` and `plan` share it, so they cannot disagree about the work.
 */

import { resolve } from "node:path";
import type { CheckDefinition, CheckPackV1 } from "../core/check-pack";
import { GatesError } from "../core/errors";
import { evaluatePolicyRules, policySha256, type ResolvedCheckRequirement } from "../core/policy";
import { resolveGitContext } from "./exec";
import { MONOTONE_CHECK_ID, MONOTONE_PACK } from "./monotone-check";
import { loadJudgingPolicy, loadNamedPacks } from "./policy-base";

export interface RegisteredCheck {
  readonly pack: string;
  readonly def: CheckDefinition;
  /**
   * The base ref's copy of the key file this check names, for a pack named on the command line. Any other check, and
   * every waiver and skip, trusts `judging.trustFiles`, which a base policy alone fills.
   */
  readonly trustFiles?: ReadonlyMap<string, string | null>;
}

export interface EvaluateGatesOptions {
  readonly cwd: string;
  readonly packs?: ReadonlyArray<string>;
  readonly policyPath?: string;
  readonly checkFilter?: ReadonlyArray<string>;
  readonly baseRef?: string;
  readonly headRef?: string;
  readonly changedFiles?: ReadonlyArray<string>;
  readonly labels?: ReadonlyArray<string>;
  readonly surfaces?: ReadonlyArray<string>;
  readonly actor?: string;
  readonly onboardingUrl?: string;
  readonly mandateProofPath?: string;
  readonly waiverProofPath?: string;
  readonly issue?: string;
  readonly receiptsPath?: string;
  readonly receiptStoreUrl?: string;
  readonly env?: Readonly<Record<string, string | undefined>>;
}

/** Loads the policy and packs that judge a run, and the checks it requires, in order. Runs nothing. */
export async function resolvePlan(options: EvaluateGatesOptions) {
  const cwd = resolve(options.cwd);
  const env = options.env ?? process.env;
  const loadedPacks = new Map<string, CheckPackV1>();
  const checkDefs = new Map<string, RegisteredCheck>();

  const registerPack = (pack: CheckPackV1, trustFiles?: RegisteredCheck["trustFiles"]): void => {
    loadedPacks.set(pack.pack, pack);
    for (const def of pack.checks) {
      const keys = "jwks_path" in def ? def.jwks_path : undefined;
      const held = keys !== undefined ? trustFiles?.get(keys) : undefined;
      checkDefs.set(def.id, { pack: pack.pack, def, ...(keys !== undefined && held !== undefined ? { trustFiles: new Map([[keys, held]]) } : {}) });
    }
  };

  const judging =
    options.policyPath !== undefined
      ? loadJudgingPolicy({
          cwd,
          policyPath: options.policyPath,
          env,
          ...(options.baseRef !== undefined ? { baseRef: options.baseRef } : {}),
          ...(options.headRef !== undefined ? { headRef: options.headRef } : {}),
        })
      : undefined;
  const policy = judging?.policy;
  const policySha = policy !== undefined ? await policySha256(policy) : undefined;

  const named = loadNamedPacks(options.packs ?? [], { cwd, env, ...(options.baseRef !== undefined ? { baseRef: options.baseRef } : {}) });
  // The last definition of a check wins, so a pack only the change holds goes first and replaces nothing.
  for (const pack of [...named.adopted, ...(judging?.packs ?? [])]) registerPack(pack);
  for (const pack of named.pinned) registerPack(pack, named.trustFiles);
  const explicitPacks = [...named.pinned, ...named.adopted];

  if (policy === undefined && explicitPacks.length === 0) {
    throw new GatesError(
      "invalid_arguments",
      "Specify at least one --pack <ref> or --policy <file> (e.g. --pack launch-readiness@1)",
    );
  }

  const gitCtx = await resolveGitContext({
    cwd,
    ...(options.baseRef !== undefined ? { baseRef: options.baseRef } : {}),
    ...(options.headRef !== undefined ? { headRef: options.headRef } : {}),
    ...(options.changedFiles !== undefined ? { explicitFiles: options.changedFiles } : {}),
    ...(options.actor !== undefined ? { actorOverride: options.actor } : {}),
    env,
  });

  if (policy !== undefined && gitCtx.diffError !== undefined) {
    throw new GatesError("policy_base_unresolved", `Cannot list the files changed since ${options.baseRef}, and path rules would match nothing: ${gitCtx.diffError}`);
  }

  const requiredMap = new Map<string, ResolvedCheckRequirement>();
  if (policy !== undefined) {
    const resolved = evaluatePolicyRules(policy, loadedPacks, {
      changedFiles: gitCtx.changedFiles,
      labels: options.labels ?? [],
      surfaces: options.surfaces ?? [],
      ...(gitCtx.branch !== undefined ? { branch: gitCtx.branch } : {}),
    });
    for (const req of resolved) requiredMap.set(req.check_id, req);
  }
  for (const pack of explicitPacks) {
    for (const check of pack.checks) {
      if (!requiredMap.has(check.id)) {
        requiredMap.set(check.id, { check_id: check.id, pack: pack.pack, rule_ids: [] });
      }
    }
  }

  const deltas = judging?.deltas ?? [];
  if (deltas.length > 0) requiredMap.set(MONOTONE_CHECK_ID, { check_id: MONOTONE_CHECK_ID, pack: MONOTONE_PACK, rule_ids: [] });

  const filterSet =
    options.checkFilter !== undefined && options.checkFilter.length > 0
      ? new Set(options.checkFilter)
      : undefined;
  const plan = [...requiredMap.values()]
    .filter((req) => filterSet === undefined || filterSet.has(req.check_id))
    // The pack reported is the one whose definition runs.
    .map((req) => {
      const own = req.pack === MONOTONE_PACK || req.mandate !== undefined || req.receipt !== undefined;
      return own ? req : { ...req, pack: checkDefs.get(req.check_id)?.pack ?? req.pack };
    })
    .sort((a, b) => a.check_id.localeCompare(b.check_id));

  return { cwd, env, judging, policy, policySha, checkDefs, gitCtx, deltas, plan };
}
