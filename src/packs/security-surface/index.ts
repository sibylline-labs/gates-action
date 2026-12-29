/**
 * Built-in `security-surface@1` check pack: static CI workflow posture checks.
 */

import { CHECK_PACK_SCHEMA, type CheckPackV1 } from "../../core/check-pack";
import { GatesError } from "../../core/errors";
import type { CheckExecutionResult, CheckRunContext } from "../../runner/types";
import { runCiUnprotectedSecretWorkflowCheck, runCiUnreviewedTagDeployCheck } from "./ci-checks";

export const SECURITY_SURFACE_PACK_ID = "security-surface@1" as const;

export const SECURITY_SURFACE_PACK: CheckPackV1 = {
  schema: CHECK_PACK_SCHEMA,
  pack: SECURITY_SURFACE_PACK_ID,
  description: "Static GitHub Actions workflow checks: unreviewed tag deploys and unguarded branch secret reads.",
  checks: [
    {
      id: "security-surface/ci-unreviewed-tag-deploy",
      kind: "builtin",
      handler: "security-surface/ci-unreviewed-tag-deploy",
      description:
        "Fail when a workflow deploys on `push: tags` without a protected `environment:` gate and a main-ancestry check.",
    },
    {
      id: "security-surface/ci-unprotected-secret-workflow",
      kind: "builtin",
      handler: "security-surface/ci-unprotected-secret-workflow",
      description:
        "Fail when a workflow triggered by arbitrary branch push or pull_request reads secrets.* without a protected `environment:` gate.",
    },
  ],
};

export async function runSecuritySurfaceHandler(
  handler: string,
  config: Readonly<Record<string, unknown>>,
  ctx: CheckRunContext,
): Promise<CheckExecutionResult> {
  switch (handler) {
    case "security-surface/ci-unreviewed-tag-deploy":
      return runCiUnreviewedTagDeployCheck(config, ctx);
    case "security-surface/ci-unprotected-secret-workflow":
      return runCiUnprotectedSecretWorkflowCheck(config, ctx);
    default:
      throw new GatesError("unknown_check", `Unknown built-in handler "${handler}"`);
  }
}
