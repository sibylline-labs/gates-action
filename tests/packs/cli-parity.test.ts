import { describe, expect, test } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runPublicCliParityCheck } from "../../src/packs/launch-readiness/cli-parity";

function makeCliFixture(): string {
  const base = join(process.cwd(), ".scratch");
  mkdirSync(base, { recursive: true });
  const dir = mkdtempSync(join(base, "cli-parity-"));
  mkdirSync(join(dir, "bin"), { recursive: true });
  writeFileSync(
    join(dir, "package.json"),
    JSON.stringify({ name: "demo-cli", version: "1.0.0", bin: { democli: "./bin/democli.mjs" } }),
  );
  const script = `#!/usr/bin/env node
const args = process.argv.slice(2);
if (args[0] === "--help" || args.length === 0) {
  console.log(\`Usage: democli <command> [options]

Commands:
  deploy       Deploy a release
  check        Run checks

Global options:
  --help, -h   Show help
  --verbose, -v Verbose output
\`);
  process.exit(0);
}
if (args[0] === "deploy" && args[1] === "--help") {
  console.error("Usage error: Unknown flag: --help");
  process.exit(2);
}
if (args[0] === "deploy") {
  console.error("Usage: democli deploy [--env <name>] [--dry-run]");
  process.exit(2);
}
if (args[0] === "check") {
  console.log("Usage: democli check [--strict]");
  process.exit(0);
}
`;
  writeFileSync(join(dir, "bin/democli.mjs"), script, "utf8");
  chmodSync(join(dir, "bin/democli.mjs"), 0o755);
  return dir;
}

describe("packs/launch-readiness/public-cli-parity", () => {
  // admits: boundary-io: spawns a real CLI binary to build the --help and fallback bare-usage tree, verifying line continuations, quoted args, -- passthrough, and seeded verb/flag mismatches.
  test("passes valid invocations (including fallback bare usage and -- passthrough) and fails red on missing verb or flag", () => {
    const dir = makeCliFixture();
    try {
      const ctx = {
        cwd: dir,
        subjectSha: "69af4dddb953a4e8bebcbaead6fa68ef1a8d2363",
        actor: "test",
        changedFiles: [],
        env: process.env,
      };

      writeFileSync(
        join(dir, "README.md"),
        [
          "# Demo CLI",
          "```bash",
          "$ DEBUG=1 npx democli deploy \\",
          '  --env="prod" --dry-run -vh -- git status --short',
          'democli check --strict "--not-a-flag" | cat',
          "```",
        ].join("\n"),
      );
      const pass = runPublicCliParityCheck({}, ctx);
      expect(pass.verdict).toBe("pass");

      // Seeded missing verb + bogus flag -> must fail red
      writeFileSync(
        join(dir, "README.md"),
        [
          "# Demo CLI",
          "```bash",
          "npx democli nonexistent-verb --env prod",
          "democli deploy --bogus-flag=1",
          "```",
        ].join("\n"),
      );
      const fail = runPublicCliParityCheck({}, ctx);
      expect(fail.verdict).toBe("fail");
      const messages = (fail.evidence.diagnostics ?? []).map((d) => d.message).join("\n");
      expect(messages).toContain("nonexistent-verb");
      expect(messages).toContain("--bogus-flag");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
