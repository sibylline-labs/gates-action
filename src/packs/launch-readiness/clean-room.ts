/**
 * `launch-readiness/clean-room-install` — pack `npm pack` tarball, verify every
 * declared bin file is present inside the archive, install into an isolated empty
 * consumer directory under stripped environment variables, and execute smoke commands.
 */

import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AttestationDiagnostic } from "../../core/attestation";
import { buildCleanEnv, runCommand } from "../../runner/exec";
import type { CheckExecutionResult, CheckRunContext } from "../../runner/types";
import { discoverPackage, normalizeTarBinPath } from "./package-discovery";

function parseTarballName(stdout: string): string | null {
  const lines = stdout
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.endsWith(".tgz"));
  return lines.length > 0 ? lines[lines.length - 1]! : null;
}

export function runCleanRoomInstallCheck(
  config: Readonly<Record<string, unknown>>,
  ctx: CheckRunContext,
): CheckExecutionResult {
  const pkgDirOverride = typeof config.package_dir === "string" ? config.package_dir : undefined;
  const pkg = discoverPackage(ctx.cwd, pkgDirOverride);
  if (pkg === null) {
    return {
      verdict: "fail",
      evidence: {
        kind: "check-output",
        summary: "No publishable package.json found for clean-room install check",
        diagnostics: [{ code: "clean_room_failed", severity: "error", message: "No package.json discovered" }],
      },
    };
  }

  const sandbox = mkdtempSync(join(tmpdir(), "gates-clean-room-"));
  const packDir = join(sandbox, "pack");
  const consumerDir = join(sandbox, "consumer");
  const homeDir = join(sandbox, "home");
  mkdirSync(packDir, { recursive: true });
  mkdirSync(consumerDir, { recursive: true });
  mkdirSync(homeDir, { recursive: true });

  const cleanEnv = buildCleanEnv(ctx.env, homeDir);
  const timeoutMs = typeof config.timeout_ms === "number" ? config.timeout_ms : 120_000;

  try {
    // 1. Pack tarball with --ignore-scripts
    const pack = runCommand(
      ["npm", "pack", "--ignore-scripts", "--silent", "--pack-destination", packDir],
      { cwd: pkg.packageDir, env: cleanEnv, timeoutMs },
    );
    const tgzName = parseTarballName(pack.stdout);
    if (pack.status !== 0 || tgzName === null) {
      return {
        verdict: "fail",
        evidence: {
          kind: "check-output",
          summary: `npm pack failed (exit ${pack.status})`,
          diagnostics: [{ code: "clean_room_failed", severity: "error", message: "npm pack did not produce a .tgz tarball" }],
          ...(pack.stderr.length > 0 ? { stderr: pack.stderr } : {}),
        },
      };
    }

    const tarballPath = join(packDir, tgzName);
    if (!existsSync(tarballPath)) {
      return {
        verdict: "fail",
        evidence: {
          kind: "check-output",
          summary: "Packed tarball missing on disk",
          diagnostics: [{ code: "clean_room_failed", severity: "error", message: `Expected tarball ${tgzName} not found` }],
        },
      };
    }

    // 2. Inspect archive entries to verify every declared bin file is actually packed
    const listing = runCommand(["tar", "-tzf", tarballPath], { cwd: sandbox, env: cleanEnv, timeoutMs: 15_000 });
    if (listing.status !== 0) {
      return {
        verdict: "fail",
        evidence: {
          kind: "check-output",
          summary: "Tarball archive is unreadable or corrupted",
          diagnostics: [{ code: "clean_room_failed", severity: "error", message: "tar -tzf failed on packed archive" }],
        },
      };
    }
    const packedEntries = new Set(listing.stdout.split("\n").map((l) => l.trim()).filter(Boolean));
    const missingBins: Array<AttestationDiagnostic> = [];
    for (const [binName, relBin] of Object.entries(pkg.bins)) {
      const expectedEntry = normalizeTarBinPath(relBin);
      if (!packedEntries.has(expectedEntry)) {
        missingBins.push({
          code: "clean_room_failed",
          severity: "error",
          message: `Declared bin "${binName}" (${expectedEntry}) is absent from packed tarball`,
        });
      }
    }
    if (missingBins.length > 0) {
      return {
        verdict: "fail",
        evidence: {
          kind: "check-output",
          summary: `Tarball is missing ${missingBins.length} declared bin file(s)`,
          details: { package: pkg.name, packed_files: packedEntries.size },
          diagnostics: missingBins,
        },
      };
    }

    // 3. Install tarball into isolated empty consumer directory under stripped env
    writeFileSync(
      join(consumerDir, "package.json"),
      `${JSON.stringify({ name: "gates-clean-room-consumer", private: true, type: "module" })}\n`,
      "utf8",
    );
    const hasDeps = Object.keys(pkg.dependencies).length > 0;
    const installArgs = ["npm", "install", "--ignore-scripts", "--no-audit", "--no-fund"];
    if (!hasDeps || config.offline === true) installArgs.push("--offline");
    installArgs.push(tarballPath);

    const inst = runCommand(installArgs, { cwd: consumerDir, env: cleanEnv, timeoutMs });
    if (inst.status !== 0) {
      return {
        verdict: "fail",
        evidence: {
          kind: "check-output",
          summary: `Clean-room npm install failed (exit ${inst.status})`,
          diagnostics: [{ code: "clean_room_failed", severity: "error", message: `npm install exited ${inst.status}` }],
          ...(inst.stderr.length > 0 ? { stderr: inst.stderr } : {}),
        },
      };
    }

    // 4. Execute configured smoke_commands or default `<bin> --help` for every declared bin
    const smokeSpecs: Array<ReadonlyArray<string>> = [];
    if (Array.isArray(config.smoke_commands)) {
      for (const entry of config.smoke_commands) {
        if (Array.isArray(entry) && entry.every((x) => typeof x === "string") && entry.length > 0) {
          smokeSpecs.push(entry as ReadonlyArray<string>);
        }
      }
    } else {
      for (const binName of Object.keys(pkg.bins).sort()) {
        smokeSpecs.push([join(consumerDir, "node_modules/.bin", binName), "--help"]);
      }
    }

    const smokeEnv = {
      ...cleanEnv,
      PATH: `${join(consumerDir, "node_modules/.bin")}:${cleanEnv.PATH}`,
    };
    const diagnostics: Array<AttestationDiagnostic> = [];
    for (const argv of smokeSpecs) {
      const run = runCommand(argv, { cwd: consumerDir, env: smokeEnv, timeoutMs: 30_000 });
      if (run.status !== 0) {
        diagnostics.push({
          code: "clean_room_failed",
          severity: "error",
          message: `Clean-room smoke command failed (exit ${run.status}): ${argv[0] ?? ""}`,
        });
      }
    }

    const passed = diagnostics.length === 0;
    return {
      verdict: passed ? "pass" : "fail",
      evidence: {
        kind: "check-output",
        summary: passed
          ? `Clean-room pack, install, and ${smokeSpecs.length} smoke command(s) passed for ${pkg.name}`
          : `Clean-room smoke verification failed (${diagnostics.length} failure(s))`,
        details: {
          package: pkg.name,
          packed_files: packedEntries.size,
          smoke_commands_run: smokeSpecs.length,
        },
        ...(diagnostics.length > 0 ? { diagnostics } : {}),
      },
    };
  } finally {
    rmSync(sandbox, { recursive: true, force: true });
  }
}
