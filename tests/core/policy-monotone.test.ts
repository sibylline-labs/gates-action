import { describe, expect, test } from "bun:test";
import { parseCheckPackYaml, type CheckPackV1 } from "../../src/core/check-pack";
import { parseGatesPolicyYaml } from "../../src/core/policy";
import { classifyPolicy, type FileState, type PolicySide } from "../../src/core/policy-monotone";
import { classifyVocabulary } from "../../src/core/vocabulary";

const BASE = `
schema: gates-policy@2
packs: [ci-pack.yaml]
config:
  ci-pack/lint: { level: strict }
receipts:
  path: .gates/receipts
  jwks_path: .gates/jwks.json
surfaces:
  auth: { class_taxonomy: docs/auth.md }
rules:
  - id: auth
    when:
      paths: [src/auth.ts, "src/keys/**", "!src/keys/README.md"]
    require:
      - receipt: adversarial-review
        allow_skipped: false
        require_human_grant: true
      - ci-pack/lint
      - mandate: "mandate:work:admin?work_ref=github:acme/repo"
        jwks_path: .gates/jwks.json
  - id: auth-tag
    when: { surface: [auth, keys] }
    require: ["receipt:adversarial-review"]
`;

const PACK = `
schema: check-pack@1
pack: ci-pack@1
checks:
  - { id: ci-pack/lint, kind: shell, command: [make, lint] }
`;

const JWK = { kty: "EC", crv: "P-256", kid: "v1", x: "AAAA", y: "BBBB" };
const text = (value: string): FileState => ({ kind: "text", text: value });

function side(yaml: string, pack = PACK, files: Record<string, FileState> = {}): PolicySide {
  const parsed: CheckPackV1 = parseCheckPackYaml(pack);
  return {
    policy: parseGatesPolicyYaml(yaml),
    packs: [parsed],
    files: new Map(
      Object.entries({
        "docs/auth.md": text("# Auth\n\n## AU1: Fail-open\n\nBody.\n"),
        ".gates/jwks.json": text(JSON.stringify({ keys: [JWK] })),
        ...files,
      }),
    ),
  };
}

const verdicts = (head: PolicySide): string => {
  const rows = classifyPolicy(side(BASE), head);
  return rows.some((r) => r.verdict === "wider") ? "wider" : rows.length > 0 ? "tighter" : "same";
};
const swap = (from: string, to: string): PolicySide => {
  expect(BASE).toContain(from);
  return side(BASE.replace(from, to));
};

describe("core/policy-monotone", () => {
  // admits: algorithmic: every policy dimension has its own ordering (sets, ordered negations, strict booleans, trust anchors); a wrong direction lets a PR lower its own bar and no type can see it.
  test("orders each policy edit as same, tighter, or wider", () => {
    const cases: ReadonlyArray<readonly [name: string, expected: string, head: PolicySide]> = [
      ["unchanged", "same", side(BASE)],
      ["path added", "tighter", swap("paths: [src/auth.ts,", "paths: [src/new.ts, src/auth.ts,")],
      ["path removed", "wider", swap("src/auth.ts, ", "")],
      ["path replaced", "wider", swap("src/auth.ts,", "src/other.ts,")],
      ["negation added", "wider", swap("[src/auth.ts,", "[src/auth.ts, \"!src/auth.ts\",")],
      ["negation removed", "tighter", swap(', "!src/keys/README.md"', "")],
      ["negation moved behind the path it now excludes", "wider", side(BASE.replace('[src/auth.ts, "src/keys/**", "!src/keys/README.md"]', '["src/keys/**", "!src/keys/README.md", src/auth.ts]'))],
      ["condition added", "wider", swap("when: { surface: [auth, keys] }", "when: { surface: [auth, keys], labels: [big] }")],
      ["condition dropped", "tighter", swap("when: { surface: [auth, keys] }", "when: { always: true }")],
      ["rule disabled", "wider", swap("when: { surface: [auth, keys] }", "when: { surface: [auth, keys], always: false }")],
      ["surface tag removed", "wider", swap("[auth, keys]", "[auth]")],
      ["allow_skipped relaxed", "wider", swap("allow_skipped: false", "allow_skipped: true")],
      ["allow_skipped dropped", "wider", swap("        allow_skipped: false\n", "")],
      ["require_human_grant relaxed", "wider", swap("require_human_grant: true", "require_human_grant: false")],
      ["requirement tightened", "tighter", swap('require: ["receipt:adversarial-review"]', "require: [{ receipt: adversarial-review, allow_skipped: false }]")],
      ["requirement added", "tighter", swap('require: ["receipt:adversarial-review"]', 'require: ["receipt:adversarial-review", "receipt:audit-surfaces"]')],
      ["requirement removed", "wider", swap("      - ci-pack/lint\n", "")],
      ["mandate requirement displaced by an earlier one", "wider", swap('      - mandate: "mandate:work', '      - "mandate:work:admin"\n      - mandate: "mandate:work')],
      ["mandate organisation pinned", "tighter", swap("        jwks_path: .gates/jwks.json\n", "        jwks_path: .gates/jwks.json\n        expected_org_id: org_a\n")],
      ["mandate key file moved", "wider", swap("        jwks_path: .gates/jwks.json\n", "        jwks_path: .gates/mine.json\n")],
      ["mandate scope changed beside a new pin", "wider", swap('github:acme/repo"\n', 'github:acme"\n        expected_org_id: org_a\n')],
      ["receipt source moved", "wider", swap("path: .gates/receipts", "path: .gates/elsewhere")],
      ["jwks path moved", "wider", swap("  jwks_path: .gates/jwks.json\nsurfaces", "  jwks_path: .gates/mine.json\nsurfaces")],
      ["org pinned", "tighter", swap("  path: .gates/receipts\n", "  path: .gates/receipts\n  expected_org_id: org_a\n")],
      ["receipt issue pinned to an old one", "wider", swap("- receipt: adversarial-review\n", "- receipt: adversarial-review\n        issue: ABC-1\n")],
      ["check config changed", "wider", swap("level: strict", "level: lax")],
      ["surface vocabulary undeclared", "wider", swap("surfaces:\n  auth: { class_taxonomy: docs/auth.md }\n", "")],
      ["check definition changed", "wider", side(BASE, PACK.replace("[make, lint]", "[\"true\"]"))],
      ["check added to a pack", "tighter", side(BASE, `${PACK}  - { id: ci-pack/test, kind: shell, command: [make, test] }\n`)],
      ["vocabulary class appended", "tighter", side(BASE, PACK, { "docs/auth.md": text("# Auth\n\n## AU1: Fail-open\n\nBody.\n\n## AU2: Replay\n\nMore.\n") })],
      ["vocabulary class edited", "wider", side(BASE, PACK, { "docs/auth.md": text("# Auth\n\n## AU1: Fail-open\n\nSofter.\n") })],
      ["vocabulary deleted", "wider", side(BASE, PACK, { "docs/auth.md": { kind: "absent" } })],
      ["trust key added", "wider", side(BASE, PACK, { ".gates/jwks.json": text(JSON.stringify({ keys: [JWK, { ...JWK, kid: "mine" }] })) })],
      ["trust key removed", "tighter", side(BASE, PACK, { ".gates/jwks.json": text(JSON.stringify({ keys: [] })) })],
    ];
    expect(cases.map(([name, , head]) => [name, verdicts(head)])).toEqual(cases.map(([name, expected]) => [name, expected]));
  });

  // admits: algorithmic: matched rules merge their receipt options, so a rule that only adds text can still redirect an existing requirement; the merge order hides it from a per-rule diff.
  test("an added rule is tighter unless its options redirect a requirement the base already has", () => {
    const added = (req: string): PolicySide => side(`${BASE}  - id: extra\n    when: { always: true }\n    require: [${req}]\n`);
    expect(verdicts(added("receipt:new-gate"))).toBe("tighter");
    expect(verdicts(added("{ receipt: adversarial-review, allow_skipped: false }"))).toBe("tighter");
    expect(verdicts(added("{ receipt: adversarial-review, receipt_path: mine.json }"))).toBe("wider");
    expect(verdicts(added("{ receipt: adversarial-review, jwks_path: mine.json }"))).toBe("wider");
    expect(verdicts(added("{ receipt: adversarial-review, issue: ABC-1 }"))).toBe("wider");
    expect(verdicts(added("{ receipt: adversarial-review, allow_insecure_http: true }"))).toBe("wider");

    // Broadening a rule carries its own options onto diffs that only another rule covered.
    const narrow = `${BASE}  - id: extra\n    when: { labels: [big] }\n    require: [{ receipt: adversarial-review, jwks_path: other.json }]\n`;
    const broadened = classifyPolicy(side(narrow), side(narrow.replace("{ labels: [big] }", "{ always: true }")));
    expect(broadened.map((r) => [r.field, r.verdict])).toContainEqual(["receipt:adversarial-review.jwks_path", "wider"]);
  });

  // admits: algorithmic: an appended tail can hide text in a fence, reuse a class id, or add a non-class heading; each must read wider although the base text is intact.
  test("a vocabulary change is tighter only when it appends whole new classes", () => {
    const base = text("## AU1: One\n\nBody.\n");
    const append = (tail: string) => classifyVocabulary(base, text(`## AU1: One\n\nBody.\n${tail}`)).verdict;
    expect(append("")).toBe("same");
    expect(append("\n## AU2: Two\n\nBody.\n")).toBe("tighter");
    expect(append("\nAU1 no longer applies.\n")).toBe("wider");
    expect(append("\n## AU1: One again\n")).toBe("wider");
    expect(append("\n## AU2: Two\n\n# Exemptions\n")).toBe("wider");
    expect(append("\n## AU2: Two\n\nExemptions\n==========\n")).toBe("wider");
    expect(append("\n## AU2: Two\n\n```\nopen\n")).toBe("wider");
    expect(classifyVocabulary(base, { kind: "symlink" }).verdict).toBe("wider");
    expect(classifyVocabulary({ kind: "absent" }, base).verdict).toBe("tighter");
  });
});
