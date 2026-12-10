import { describe, expect, test } from "bun:test";
import { parseCheckPackYaml } from "../../src/core/check-pack";
import { GatesError } from "../../src/core/errors";
import { evaluatePolicyRules, parseGatesPolicyYaml } from "../../src/core/policy";

describe("core/policy", () => {
  const samplePack = parseCheckPackYaml(`
schema: check-pack@1
pack: sample-pack@1
checks:
  - id: sample-pack/z-check
    kind: shell
    command: ["echo", "z"]
  - id: sample-pack/a-check
    kind: shell
    command: ["echo", "a"]
`);

  // admits: algorithmic: verifies strict YAML duplicate-key rejection, glob matching with negation, multi-predicate AND/OR rule evaluation, and deterministic sorted output.
  test("parses gates-policy@2, evaluates path/label/surface/branch predicates deterministically, and rejects duplicate keys", () => {
    const policy = parseGatesPolicyYaml(`
schema: gates-policy@2
packs:
  - sample-pack@1
rules:
  - id: code-change
    when:
      paths: ["src/**", "!src/**/*.test.ts"]
      branches: ["main", "feat/*"]
    require:
      - sample-pack@1
  - id: auth-mandate
    when:
      paths: ["src/auth/**"]
      labels: ["security"]
    require:
      - mandate: "mandate:work:admin?work_ref=github:acme/repo"
  - id: docs-check
    when:
      surface: ["docs"]
    require:
      - check: sample-pack/a-check
`);

    const packs = new Map([[samplePack.pack, samplePack]]);
    const matched = evaluatePolicyRules(policy, packs, {
      changedFiles: ["src/auth/login.ts", "src/foo.test.ts"],
      labels: ["security"],
      surfaces: ["docs"],
      branch: "feat/v2",
    });

    expect(matched.map((m) => m.check_id)).toEqual([
      "mandate/auth-mandate",
      "sample-pack/a-check",
      "sample-pack/z-check",
    ]);
    expect(matched[1]!.rule_ids).toEqual(["code-change", "docs-check"]);

    // Negation excludes test-only changes
    const testOnly = evaluatePolicyRules(policy, packs, {
      changedFiles: ["src/foo.test.ts"],
      labels: [],
      surfaces: [],
      branch: "feat/v2",
    });
    expect(testOnly).toEqual([]);

    // Duplicate YAML keys fail closed
    expect(() =>
      parseGatesPolicyYaml("schema: gates-policy@2\nschema: gates-policy@2\nrules: []\n"),
    ).toThrow(GatesError);
  });

  // admits: algorithmic: verifies fail-closed errors when a matched rule references an unloaded pack or unknown check id.
  test("fails closed on unknown pack or unknown check id", () => {
    const badPackPolicy = parseGatesPolicyYaml(`
schema: gates-policy@2
rules:
  - id: r1
    when: { always: true }
    require: ["missing-pack@1"]
`);
    expect(() =>
      evaluatePolicyRules(badPackPolicy, new Map(), { changedFiles: [], labels: [], surfaces: [] }),
    ).toThrow(/unknown pack/);

    const badCheckPolicy = parseGatesPolicyYaml(`
schema: gates-policy@2
rules:
  - id: r1
    when: { always: true }
    require: ["sample-pack/nonexistent"]
`);
    expect(() =>
      evaluatePolicyRules(badCheckPolicy, new Map([[samplePack.pack, samplePack]]), {
        changedFiles: [],
        labels: [],
        surfaces: [],
      }),
    ).toThrow(/unknown check/);
  });

  // admits: algorithmic: verifies receipt:<gate> shorthand, object options, policy receipts defaults, monotone merge across duplicate matched rules, conflicting-source refusal, and raw token refusal.
  test("parses receipt requirements, merges duplicate matched rules monotonically, and rejects raw token or conflicting sources", () => {
    const policy = parseGatesPolicyYaml(`
schema: gates-policy@2
receipts:
  path: .gates/receipts.json
  issue: ABC-123
rules:
  - id: workflow-spine
    when: { always: true }
    require:
      - receipt:understand-scope
      - receipt:plan-review
      - receipt:final-gates
  - id: strict-auth
    when:
      paths: ["src/auth/**"]
    require:
      - receipt: plan-review
        allow_skipped: false
        require_human_grant: true
`);

    expect(policy.receipts).toEqual({ path: ".gates/receipts.json", issue: "ABC-123" });
    const resolved = evaluatePolicyRules(policy, new Map(), {
      changedFiles: ["src/auth/token.ts"],
      labels: [],
      surfaces: [],
    });

    expect(resolved.map((r) => r.check_id)).toEqual([
      "receipt/final-gates",
      "receipt/plan-review",
      "receipt/understand-scope",
    ]);
    const planReq = resolved.find((r) => r.check_id === "receipt/plan-review");
    expect(planReq?.pack).toBe("policy-receipt@2");
    expect(planReq?.rule_ids).toEqual(["strict-auth", "workflow-spine"]);
    expect(planReq?.receipt?.allow_skipped).toBe(false);
    expect(planReq?.receipt?.require_human_grant).toBe(true);

    // Conflicting sources across matched rules fail closed
    const conflicting = parseGatesPolicyYaml(`
schema: gates-policy@2
rules:
  - id: r1
    when: { always: true }
    require:
      - receipt: plan-review
        receipt_path: a.json
  - id: r2
    when: { always: true }
    require:
      - receipt: plan-review
        store_url: https://api.example.com
`);
    expect(() =>
      evaluatePolicyRules(conflicting, new Map(), { changedFiles: [], labels: [], surfaces: [] }),
    ).toThrow(/Conflicting/);

    // Raw token literal forbidden in YAML
    expect(() =>
      parseGatesPolicyYaml(`
schema: gates-policy@2
receipts:
  store_url: https://api.example.com
  token: never-allow-raw-token
rules:
  - id: r1
    when: { always: true }
    require: ["receipt:final-gates"]
`),
    ).toThrow(/token_env/);
  });
});
