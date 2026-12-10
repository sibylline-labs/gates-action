import { describe, expect, test } from "bun:test";
import { parseCheckPackYaml } from "../../src/core/check-pack";
import { GatesError } from "../../src/core/errors";

describe("core/check-pack", () => {
  // admits: algorithmic: validates discriminated parsing of all four declarative check kinds and duplicate check-id / missing-field refusal.
  test("parses all four declarative check kinds and rejects malformed manifests", () => {
    const pack = parseCheckPackYaml(`
schema: check-pack@1
pack: full-demo@1
description: All four check kinds
checks:
  - id: full-demo/shell-argv
    kind: shell
    command: ["echo", "ok"]
    timeout_ms: 5000
  - id: full-demo/ast
    kind: ast-grep
    inline_rules: "id: r\\nlanguage: TypeScript\\nrule: { pattern: eval($X) }"
    paths: ["src"]
  - id: full-demo/probe
    kind: http-probe
    url: https://example.com/health
    expect_status: [200, 204]
    forbid_body_contains: ["waitlist"]
  - id: full-demo/mandate
    kind: mandate-verify
    proof_path: .gates/proof.json
    required_scope: "mandate:work:admin?work_ref=github:acme/repo"
  - id: full-demo/receipt
    kind: receipt-verify
    gate: plan-review
    receipt_path: .gates/receipts.json
    allow_skipped: false
`);

    expect(pack.checks).toHaveLength(5);
    expect(pack.checks.map((c) => c.kind)).toEqual(["shell", "ast-grep", "http-probe", "mandate-verify", "receipt-verify"]);

    // Reject receipt-verify specifying both receipt_path and store_url or a raw token
    expect(() =>
      parseCheckPackYaml(`
schema: check-pack@1
pack: bad-receipt@1
checks:
  - id: bad-receipt/both
    kind: receipt-verify
    gate: plan-review
    receipt_path: a.json
    store_url: https://api.example.com
`),
    ).toThrow(GatesError);

    expect(() =>
      parseCheckPackYaml(`
schema: check-pack@1
pack: bad-token@1
checks:
  - id: bad-token/raw
    kind: receipt-verify
    gate: plan-review
    store_url: https://api.example.com
    token: literal-not-allowed
`),
    ).toThrow(/token_env/);

    // Reject both command and run on shell check
    expect(() =>
      parseCheckPackYaml(`
schema: check-pack@1
pack: bad@1
checks:
  - id: bad/both
    kind: shell
    command: ["echo"]
    run: "echo hi"
`),
    ).toThrow(GatesError);

    // Reject duplicate check ids
    expect(() =>
      parseCheckPackYaml(`
schema: check-pack@1
pack: dup@1
checks:
  - id: dup/one
    kind: shell
    command: ["true"]
  - id: dup/one
    kind: shell
    command: ["true"]
`),
    ).toThrow(/Duplicate check id/);
  });
});
