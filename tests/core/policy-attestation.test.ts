import { describe, expect, test } from "bun:test";
import { auditSeedFromEnv, sampledForAudit } from "../../src/core/audit-seed";
import { parseGatesPolicyYaml } from "../../src/core/policy";
import { TIER1_SURFACES } from "../../src/core/policy-attestation";

const policy = (surface: string, accept: string): string => `schema: gates-policy@2
rules:
  - id: r
    when: { surface: [${surface}] }
    require:
      - check: unit/app
        accept_attestation: ${accept}
`;

describe("core/policy-attestation", () => {
  // admits: security invariant: no tier-1 surface may accept a locally delegated signer.
  test("refuses tier-c on every tier-1 surface", () => {
    for (const surface of TIER1_SURFACES) {
      expect(() => parseGatesPolicyYaml(policy(surface, "{ min_tier: tier-c }"))).toThrow("never accepts tier-c");
    }
    expect(() => parseGatesPolicyYaml(policy("docs", "{ min_tier: tier-c }"))).not.toThrow();
  });

  // admits: security invariant: a seed needs a CI run, so it cannot be built from a commit the author controls.
  test("has no audit seed without a CI run, and samples every re-run", async () => {
    expect(auditSeedFromEnv({ GITHUB_SHA: "a".repeat(40) })).toBeNull();
    expect(auditSeedFromEnv({ GITHUB_RUN_ID: "a".repeat(40), GITHUB_RUN_ATTEMPT: "1" })).toBeNull();
    const rerun = auditSeedFromEnv({ GITHUB_RUN_ID: "1", GITHUB_RUN_ATTEMPT: "2" })!;
    expect(await sampledForAudit(rerun, 0.0001, { check_id: "unit/app", inputs_sha: "x", subject_sha: "y" })).toBe(true);
  });
});
