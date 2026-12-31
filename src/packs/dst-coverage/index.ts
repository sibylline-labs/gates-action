/**
 * Built-in `dst-coverage@1` check pack: cross-checks DST obligations against a `dst-attestation@1` run.
 */

import { CHECK_PACK_SCHEMA, type CheckPackV1 } from "../../core/check-pack";
import { GatesError } from "../../core/errors";
import type { CheckExecutionResult, CheckRunContext } from "../../runner/types";
import { runObligationsCoveredCheck } from "./coverage";

export const DST_COVERAGE_PACK_ID = "dst-coverage@1" as const;

export const DST_COVERAGE_PACK: CheckPackV1 = {
  schema: CHECK_PACK_SCHEMA,
  pack: DST_COVERAGE_PACK_ID,
  description: "Fail-closed cross-check of pragma-dst-obligation@1 obligations against a dst-attestation@1 run.",
  checks: [
    {
      id: "dst-coverage/obligations-covered",
      kind: "builtin",
      handler: "dst-coverage/obligations-covered",
      description:
        "Fail when an obligation has no attestation result, ran fewer than minSeedsCi seeds, is bound to a different commit, or did not pass.",
    },
  ],
};

export async function runDstCoverageHandler(
  handler: string,
  config: Readonly<Record<string, unknown>>,
  ctx: CheckRunContext,
): Promise<CheckExecutionResult> {
  if (handler === "dst-coverage/obligations-covered") return runObligationsCoveredCheck(config, ctx);
  throw new GatesError("unknown_check", `Unknown built-in handler "${handler}"`);
}
