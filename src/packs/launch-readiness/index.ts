/**
 * Built-in flagship `launch-readiness@1` check pack definition and handler dispatch.
 */

import { CHECK_PACK_SCHEMA, type CheckPackV1 } from "../../core/check-pack";
import { GatesError } from "../../core/errors";
import type { CheckExecutionResult, CheckRunContext } from "../../runner/types";
import { runCleanRoomInstallCheck } from "./clean-room";
import { runPublicCliParityCheck } from "./cli-parity";
import { runZeroInternalLeakCheck } from "./internal-leak";
import { runZeroFlagOnboardingCheck } from "./onboarding";

export const LAUNCH_READINESS_PACK_ID = "launch-readiness@1" as const;

export const LAUNCH_READINESS_PACK: CheckPackV1 = {
  schema: CHECK_PACK_SCHEMA,
  pack: LAUNCH_READINESS_PACK_ID,
  description:
    "Empirical public launch checks: CLI doc parity, clean-room tarball install, zero internal leaks, and optional unflagged onboarding smoke.",
  checks: [
    {
      id: "launch-readiness/public-cli-parity",
      kind: "builtin",
      handler: "launch-readiness/public-cli-parity",
      description: "Verify fenced CLI invocations in README.md and docs/** match the built binary's --help tree.",
    },
    {
      id: "launch-readiness/clean-room-install",
      kind: "builtin",
      handler: "launch-readiness/clean-room-install",
      description: "Pack npm tarball, install into an isolated empty directory with stripped env, and run smoke commands.",
    },
    {
      id: "launch-readiness/zero-internal-leak",
      kind: "builtin",
      handler: "launch-readiness/zero-internal-leak",
      description: "Fail closed on tracker prefixes, internal domains, private paths, and secret literals across files and commit messages.",
    },
    {
      id: "launch-readiness/zero-flag-onboarding",
      kind: "builtin",
      handler: "launch-readiness/zero-flag-onboarding",
      description: "Optional unflagged external-org HTTP smoke probe verifying HTTP 200 onboarding with zero manual feature flags.",
    },
  ],
};

export async function runLaunchReadinessHandler(
  handler: string,
  config: Readonly<Record<string, unknown>>,
  ctx: CheckRunContext,
): Promise<CheckExecutionResult> {
  switch (handler) {
    case "launch-readiness/public-cli-parity":
      return runPublicCliParityCheck(config, ctx);
    case "launch-readiness/clean-room-install":
      return runCleanRoomInstallCheck(config, ctx);
    case "launch-readiness/zero-internal-leak":
      return runZeroInternalLeakCheck(config, ctx);
    case "launch-readiness/zero-flag-onboarding":
      return runZeroFlagOnboardingCheck(config, ctx);
    default:
      throw new GatesError("unknown_check", `Unknown built-in handler "${handler}"`);
  }
}
