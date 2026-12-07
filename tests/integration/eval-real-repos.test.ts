import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { verifyAttestationIntegrity } from "../../src/core/attestation";
import { evaluateGates } from "../../src/runner/evaluate";

function findSiblingRepo(envVar: string, name: string): string | undefined {
  const candidates = [
    process.env[envVar],
    resolve(process.cwd(), `../../../../${name}`),
    resolve(process.cwd(), `../../../${name}`),
    resolve(process.cwd(), `../${name}`),
  ].filter((p): p is string => typeof p === "string");
  return candidates.find((p) => existsSync(join(p, "package.json")));
}

describe("integration/eval-real-repos", () => {
  // admits: integration: runs launch-readiness@1 end-to-end against real sibling opencode-teleport repository when present locally.
  test("launch-readiness@1 passes green against real opencode-teleport repository", async () => {
    const repo = findSiblingRepo("OPENCODE_TELEPORT_DIR", "opencode-teleport");
    if (repo === undefined) {
      if (process.env.REQUIRE_REAL_REPOS === "1") {
        throw new Error("REQUIRE_REAL_REPOS=1 set, but opencode-teleport sibling repo was not found");
      }
      return;
    }

    const bundle = await evaluateGates({
      cwd: repo,
      packs: ["launch-readiness@1"],
      actor: "real-repo-check",
    });

    expect(bundle.verdict).toBe("pass");
    expect(bundle.attestations.map((a) => a.check_id)).toEqual([
      "launch-readiness/clean-room-install",
      "launch-readiness/public-cli-parity",
      "launch-readiness/zero-flag-onboarding",
      "launch-readiness/zero-internal-leak",
    ]);
    for (const att of bundle.attestations) {
      expect(att.verdict).toBe("pass");
      expect((await verifyAttestationIntegrity(att)).ok).toBe(true);
    }
  }, 60_000);

  // admits: integration: runs launch-readiness@1 end-to-end against a non-mutating built copy of sibling mandate repository when present locally.
  test("launch-readiness@1 passes green against built sibling mandate repository copy", async () => {
    const repo = findSiblingRepo("MANDATE_REPO_DIR", "mandate");
    if (repo === undefined) {
      if (process.env.REQUIRE_REAL_REPOS === "1") {
        throw new Error("REQUIRE_REAL_REPOS=1 set, but mandate sibling repo was not found");
      }
      return;
    }

    const base = join(process.cwd(), ".scratch");
    mkdirSync(base, { recursive: true });
    const copy = mkdtempSync(join(base, "mandate-copy-"));
    try {
      cpSync(join(repo, "packages"), join(copy, "packages"), { recursive: true });
      cpSync(join(repo, "docs"), join(copy, "docs"), { recursive: true });
      cpSync(join(repo, "package.json"), join(copy, "package.json"));
      cpSync(join(repo, "tsconfig.json"), join(copy, "tsconfig.json"));
      cpSync(join(repo, "README.md"), join(copy, "README.md"));
      cpSync(join(repo, "LICENSE"), join(copy, "LICENSE"));

      // Build packages/core -> dist/ in the scratch copy (never mutates sibling repo)
      const build = spawnSync("bunx", ["tsc", "-p", "tsconfig.json"], {
        cwd: join(copy, "packages/core"),
        encoding: "utf8",
      });
      expect(build.status).toBe(0);

      const bundle = await evaluateGates({
        cwd: copy,
        packs: ["launch-readiness@1"],
        actor: "real-repo-check",
      });

      expect(bundle.verdict).toBe("pass");
      expect(bundle.attestations.map((a) => a.check_id)).toEqual([
        "launch-readiness/clean-room-install",
        "launch-readiness/public-cli-parity",
        "launch-readiness/zero-flag-onboarding",
        "launch-readiness/zero-internal-leak",
      ]);
      for (const att of bundle.attestations) {
        expect(att.verdict).toBe("pass");
        expect((await verifyAttestationIntegrity(att)).ok).toBe(true);
      }
    } finally {
      rmSync(copy, { recursive: true, force: true });
    }
  }, 60_000);
});
