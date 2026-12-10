import { describe, expect, test } from "bun:test";
import {
  attestationsToRiskScore,
  buildAttestationBundle,
  emitAttestation,
  formatLinearExtension,
  GatesError,
  LINEAR_KNOWN_AGENTS,
  validateLinearExtension,
  type LinearExtensionV1,
} from "../../src/index";

function parseExtensionComment(comment: string): unknown {
  expect(comment.startsWith("<!-- linear:extension ")).toBe(true);
  expect(comment.endsWith(" -->")).toBe(true);
  const inner = comment.slice("<!-- linear:extension ".length, -" -->".length);
  expect(inner.includes("-->")).toBe(false);
  expect(inner.includes("--!>")).toBe(false);
  return JSON.parse(inner) as unknown;
}

describe("core/linear-extension", () => {
  // admits: algorithmic: verifies exact v1 envelope serialization, optional visible/override/sha inclusion, and lossless JSON.parse round-trip across supported and custom agent IDs.
  test("formats valid riskScore and onBehalfOf linear:extension v1 blocks with deterministic JSON", () => {
    const sha = "0123456789abcdef0123456789abcdef01234567";
    for (const agent of [...LINEAR_KNOWN_AGENTS, "custom-runner"]) {
      const payload: LinearExtensionV1 = {
        version: 1,
        visible: true,
        plugins: [
          { plugin: "onBehalfOf", agent, model: "gemini-4-neon" },
          {
            plugin: "riskScore",
            sha,
            level: 2,
            override: true,
            explanations: ["  Gate attestation passed; 1 boundary expansion reviewed  "],
            areas: [
              { name: "  Pragma Boundaries  ", level: 2, explanation: "  New egress seam declared  " },
              { name: "Verification", level: 1, explanation: "All CI gates green" },
            ],
          },
        ],
      };
      const rendered = formatLinearExtension(payload);
      const parsed = parseExtensionComment(rendered) as LinearExtensionV1;
      expect(parsed).toEqual({
        version: 1,
        visible: true,
        plugins: [
          { plugin: "onBehalfOf", agent, model: "gemini-4-neon" },
          {
            plugin: "riskScore",
            sha,
            level: 2,
            override: true,
            explanations: ["Gate attestation passed; 1 boundary expansion reviewed"],
            areas: [
              { name: "Pragma Boundaries", level: 2, explanation: "New egress seam declared" },
              { name: "Verification", level: 1, explanation: "All CI gates green" },
            ],
          },
        ],
      });
    }
  });

  // admits: algorithmic: pins exact runtime boundary rejections at >8 areas/explanations, >60-char or multi-line area names, >200-char explanations/model, empty/whitespace strings, non-integer or out-of-range levels 0/5/1.5, and non-40-hex SHAs that TypeScript types cannot enforce.
  test("enforces strict count, length, single-line, integer level, and 40-hex SHA bounds", () => {
    const validSha = "a".repeat(40);
    // Max boundary acceptance: 8 explanations (200 chars), 8 areas (60-char name, 200-char explanation), 200-char model
    const atMax: LinearExtensionV1 = {
      version: 1,
      plugins: [
        { plugin: "onBehalfOf", agent: "opencode", model: "m".repeat(200) },
        {
          plugin: "riskScore",
          level: 4,
          sha: validSha,
          explanations: Array.from({ length: 8 }, (_, i) => `${i}${"e".repeat(199)}`),
          areas: Array.from({ length: 8 }, (_, i) => ({
            name: `${i}${"n".repeat(59)}`,
            level: ((i % 4) + 1) as 1 | 2 | 3 | 4,
            explanation: `${i}${"x".repeat(199)}`,
          })),
        },
      ],
    };
    expect(() => formatLinearExtension(atMax)).not.toThrow();

    const badPayloads: ReadonlyArray<unknown> = [
      { version: 2, plugins: [{ plugin: "riskScore", level: 1 }] },
      { version: 1, visible: "yes", plugins: [{ plugin: "riskScore", level: 1 }] },
      { version: 1, plugins: [] },
      { version: 1, plugins: [{ plugin: "riskScore", level: 0 }] },
      { version: 1, plugins: [{ plugin: "riskScore", level: 5 }] },
      { version: 1, plugins: [{ plugin: "riskScore", level: 1.5 }] },
      { version: 1, plugins: [{ plugin: "riskScore", level: 1, sha: "abc123" }] },
      { version: 1, plugins: [{ plugin: "riskScore", level: 1, sha: "A".repeat(40) }] },
      { version: 1, plugins: [{ plugin: "riskScore", level: 1, sha: "g".repeat(40) }] },
      { version: 1, plugins: [{ plugin: "riskScore", level: 1, explanations: Array.from({ length: 9 }, () => "ok") }] },
      { version: 1, plugins: [{ plugin: "riskScore", level: 1, explanations: ["   "] }] },
      { version: 1, plugins: [{ plugin: "riskScore", level: 1, explanations: ["e".repeat(201)] }] },
      {
        version: 1,
        plugins: [
          {
            plugin: "riskScore",
            level: 1,
            areas: Array.from({ length: 9 }, (_, i) => ({ name: `area-${i}`, level: 1 })),
          },
        ],
      },
      { version: 1, plugins: [{ plugin: "riskScore", level: 1, areas: [{ name: "n".repeat(61), level: 1 }] }] },
      { version: 1, plugins: [{ plugin: "riskScore", level: 1, areas: [{ name: "line1\nline2", level: 1 }] }] },
      { version: 1, plugins: [{ plugin: "riskScore", level: 1, areas: [{ name: "   ", level: 1 }] }] },
      {
        version: 1,
        plugins: [{ plugin: "riskScore", level: 1, areas: [{ name: "ok", level: 1, explanation: "x".repeat(201) }] }],
      },
      { version: 1, plugins: [{ plugin: "riskScore", level: 1, areas: [{ name: "ok", level: 1, explanation: "  " }] }] },
      { version: 1, plugins: [{ plugin: "onBehalfOf", agent: "  " }] },
      { version: 1, plugins: [{ plugin: "onBehalfOf", agent: "opencode\nbot" }] },
      { version: 1, plugins: [{ plugin: "onBehalfOf", agent: "opencode", model: "m".repeat(201) }] },
      { version: 1, plugins: [{ plugin: "onBehalfOf", agent: "opencode", model: "   " }] },
    ];

    for (const bad of badPayloads) {
      expect(() => validateLinearExtension(bad)).toThrow(GatesError);
      try {
        validateLinearExtension(bad);
      } catch (err) {
        expect((err as GatesError).code).toBe("linear_extension_invalid");
      }
    }
  });

  // admits: algorithmic: verifies runtime excess-property rejection across all 4 schema levels so Linear Reviews never silently drops the extension block when callers pass untrusted or widened objects.
  test("rejects unknown fields at envelope, onBehalfOf, riskScore, and risk area levels", () => {
    const unknownCases: ReadonlyArray<unknown> = [
      { version: 1, extraTop: true, plugins: [{ plugin: "riskScore", level: 1 }] },
      { version: 1, plugins: [{ plugin: "onBehalfOf", agent: "opencode", actor: "alice" }] },
      { version: 1, plugins: [{ plugin: "riskScore", level: 1, score: 90 }] },
      { version: 1, plugins: [{ plugin: "riskScore", level: 1, areas: [{ name: "Auth", level: 2, owner: "sec" }] }] },
      { version: 1, plugins: [{ plugin: "unknownPlugin", level: 1 }] },
    ];

    for (const bad of unknownCases) {
      expect(() => formatLinearExtension(bad as LinearExtensionV1)).toThrow(/Unknown field|Unsupported linear:extension plugin/);
    }
  });

  // admits: algorithmic: verifies HTML comment delimiter neutralization across explanations, area names, and agent/model strings while preserving exact JSON.parse string equality.
  test("escapes -->, --->, and --!> inside JSON strings without breaking HTML comments or JSON.parse", () => {
    const payload: LinearExtensionV1 = {
      version: 1,
      plugins: [
        { plugin: "onBehalfOf", agent: "custom-->agent", model: "model--!>v1" },
        {
          plugin: "riskScore",
          level: 2,
          explanations: ["Flow A --> B ---> C and HTML5 --!> close", "CLI flags --pack and --policy stay intact"],
          areas: [{ name: "edge-->case", level: 2, explanation: " nested \"-->\" inside quotes " }],
        },
      ],
    };

    const comment = formatLinearExtension(payload);
    // Must contain only the single closing --> at the very end of the HTML comment
    const firstClose = comment.indexOf("-->");
    expect(firstClose).toBe(comment.length - 3);
    expect(comment.includes("--!>")).toBe(false);

    const decoded = parseExtensionComment(comment) as LinearExtensionV1;
    expect(decoded).toEqual({
      version: 1,
      plugins: [
        { plugin: "onBehalfOf", agent: "custom-->agent", model: "model--!>v1" },
        {
          plugin: "riskScore",
          level: 2,
          explanations: ["Flow A --> B ---> C and HTML5 --!> close", "CLI flags --pack and --policy stay intact"],
          areas: [{ name: "edge-->case", level: 2, explanation: 'nested "-->" inside quotes' }],
        },
      ],
    });
  });

  // admits: algorithmic: verifies risk level derivation across pass/waived/fail/mandate/user-impact signals, >8-check overflow roll-up, long summary truncation <=200 chars, and secret redaction.
  test("maps GateAttestationBundle and GateAttestationV2 arrays to prioritized, bounded, secret-redacted riskScore plugins", async () => {
    const sha = "69af4dddb953a4e8bebcbaead6fa68ef1a8d2363";
    const passAtt = await emitAttestation({
      subject_sha: sha,
      check_id: "launch-readiness/public-cli-parity",
      pack: "launch-readiness@1",
      verdict: "pass",
      actor: "ci",
      evidence: { kind: "check-output", summary: "All CLI flags verified" },
    });

    // 1. Clean pass -> level 1
    const cleanBundle = await buildAttestationBundle({ subject_sha: sha, attestations: [passAtt] });
    const cleanScore = attestationsToRiskScore(cleanBundle);
    expect(cleanScore.level).toBe(1);
    expect(cleanScore.sha).toBe(sha);
    expect(cleanScore.areas).toEqual([
      { name: "launch-readiness/public-cli-parity", level: 1, explanation: "All CLI flags verified" },
    ]);

    // 2. Waived + Mandate proof -> level 2
    const waivedAtt = await emitAttestation({
      subject_sha: sha,
      check_id: "custom/flaky",
      pack: "custom@1",
      verdict: "waived",
      actor: "ci",
      waiver_reason: "Approved emergency waiver",
      mandate_proof: { kind: "mandate-stamp@1", chain_digest: "digest123", scope: "mandate:gate:skip?gate=custom/flaky" },
      evidence: { kind: "check-output", summary: "Skipped under stamp" },
    });
    const waivedScore = attestationsToRiskScore([passAtt, waivedAtt], { verdict: "pass", override: true });
    expect(waivedScore.level).toBe(2);
    expect(waivedScore.override).toBe(true);
    expect(waivedScore.areas?.[0]?.name).toBe("custom/flaky");
    expect(waivedScore.areas?.[0]?.level).toBe(2);

    // 3. Failed mandate check + >8 checks + >200-char summary + raw secret in options/summary -> level 4, <= 8 areas, redacted
    const fakeSecret = ["ghp", "_", "7".repeat(40)].join("");
    const failMandate = await emitAttestation({
      subject_sha: sha,
      check_id: `mandate/${"very-long-scope-segment-".repeat(4)}`,
      pack: "policy-mandate@2",
      verdict: "fail",
      actor: "ci",
      evidence: {
        kind: "mandate-verify",
        summary: `Mandate proof expired --> details: ${"x".repeat(240)} token=${fakeSecret}`,
      },
    });
    const manyChecks = [
      failMandate,
      waivedAtt,
      ...await Promise.all(
        Array.from({ length: 8 }, (_, i) =>
          emitAttestation({
            subject_sha: sha,
            check_id: `pack/check-${i}`,
            pack: "pack@1",
            verdict: "pass",
            actor: "ci",
            evidence: { kind: "inline", summary: `Check ${i} green` },
          }),
        ),
      ),
    ];
    const highRisk = attestationsToRiskScore(manyChecks);
    expect(highRisk.level).toBe(4);
    expect(highRisk.areas?.length).toBe(8);
    expect(highRisk.areas?.[0]?.level).toBe(4);
    expect(highRisk.areas?.[0]?.name.length).toBeLessThanOrEqual(60);
    expect(highRisk.areas?.[0]?.explanation?.length).toBeLessThanOrEqual(200);
    expect(highRisk.areas?.[7]?.name).toBe("+3 additional checks");

    const serialized = formatLinearExtension({ version: 1, plugins: [highRisk] });
    expect(serialized).not.toContain(fakeSecret);
    expect(parseExtensionComment(serialized)).toEqual({ version: 1, plugins: [highRisk] });
  });
});
