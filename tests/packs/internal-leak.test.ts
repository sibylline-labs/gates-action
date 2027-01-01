import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runZeroInternalLeakCheck } from "../../src/packs/launch-readiness/internal-leak";

function initTempGitRepo(): string {
  const base = join(process.cwd(), ".scratch");
  mkdirSync(base, { recursive: true });
  const dir = mkdtempSync(join(base, "leak-test-"));
  spawnSync("git", ["init", "-q"], { cwd: dir });
  spawnSync("git", ["config", "user.email", "test@example.com"], { cwd: dir });
  spawnSync("git", ["config", "user.name", "Test User"], { cwd: dir });
  return dir;
}

describe("packs/launch-readiness/zero-internal-leak", () => {
  // admits: boundary-io: exercises real git file tracking and commit-log scanning, confirming standard prefixes pass while tracker keys, internal hosts, private paths, and commit leaks fail closed without echoing raw secrets.
  test("passes clean repo with standard prefixes and fails red on seeded file and commit-message leaks", () => {
    const dir = initTempGitRepo();
    try {
      writeFileSync(join(dir, "README.md"), "# Public Tool\nImplements RFC-7515 and SHA-256 over UTF-8.\n");
      spawnSync("git", ["add", "README.md"], { cwd: dir });
      spawnSync("git", ["commit", "-q", "-m", "feat: initial clean release"], { cwd: dir });

      const ctx = {
        cwd: dir,
        subjectSha: "69af4dddb953a4e8bebcbaead6fa68ef1a8d2363",
        actor: "test",
        changedFiles: [],
        env: process.env,
      };
      const clean = runZeroInternalLeakCheck({}, ctx);
      expect(clean.verdict).toBe("pass");

      // Seeded tracker key + internal host + private path + secret literal + leaked commit trailer
      const trackerKey = ["SKW", "-9123"].join("");
      const privatePath = ["tho", "ughts/shared/plans/plan.md"].join("");
      const internalHost = ["api", "svc", "cluster", "local"].join(".");
      const fakePat = ["ghp", "_", "x".repeat(38)].join("");
      writeFileSync(
        join(dir, "leak.txt"),
        `ref: ${trackerKey}\nhost: ${internalHost}\nplan: ${privatePath}\ntoken: ${fakePat}\n`,
      );
      spawnSync("git", ["add", "leak.txt"], { cwd: dir });
      spawnSync("git", ["commit", "-q", "-m", `chore: update\n\nRefs: ${trackerKey}`], { cwd: dir });

      const leaked = runZeroInternalLeakCheck({}, ctx);
      expect(leaked.verdict).toBe("fail");
      const summary = JSON.stringify(leaked.evidence);
      expect(summary).toContain(trackerKey);
      expect(summary).toContain(["svc", "cluster", "local"].join("."));
      expect(summary).toContain("commit:");
      // Secret literal must be redacted in findings!
      expect(summary).not.toContain(fakePat);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  // admits: algorithmic: verifies RFC 8628 OAuth device user_code fixtures, calendar months, and NFR compound IDs do not false-positive while explicit forbidden_prefixes still fail closed.
  test("exempts file-scoped RFC 8628 user_code fixtures, calendar dates, and NFR compound IDs unless explicitly forbidden", () => {
    const dir = initTempGitRepo();
    try {
      const deviceCode = ["CLOUD", "-1234"].join("");
      const dateStr = ["2026-", "NOV", "-11"].join("");
      const nfrA = ["NFR-", "AUTHZ", "-1"].join("");
      const nfrB = ["NFR-", "TENANT", "-2"].join("");
      writeFileSync(
        join(dir, "device-auth.test.ts"),
        [
          `const res = { user_code: "${deviceCode}", verification_uri_complete: "https://example.com/device?code=${deviceCode}" };`,
          `expect(err).toContain("${deviceCode}");`,
          `// Release note ${dateStr} enforcing ${nfrA} and ${nfrB}`,
        ].join("\n"),
      );
      spawnSync("git", ["add", "device-auth.test.ts"], { cwd: dir });
      spawnSync("git", ["commit", "-q", "-m", "test: device auth fixture"], { cwd: dir });

      const ctx = {
        cwd: dir,
        subjectSha: "69af4dddb953a4e8bebcbaead6fa68ef1a8d2363",
        actor: "test",
        changedFiles: [],
        env: process.env,
      };
      expect(runZeroInternalLeakCheck({}, ctx).verdict).toBe("pass");
      // Explicit forbidden_prefixes overrides device-code exemption
      expect(runZeroInternalLeakCheck({ forbidden_prefixes: ["CLOUD"] }, ctx).verdict).toBe("fail");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  // admits: algorithmic: a private key is a block that spans lines, so the matcher must join lines without taking a marker alone for a key.
  test("reports a private key block in any layout, and never a marker on its own", () => {
    const begin = (kind = "") => ["-----BEGIN ", kind, "PRIVATE KEY-----"].join("");
    const end = (kind = "") => ["-----END ", kind, "PRIVATE KEY-----"].join("");
    const body = ["MIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQg0a1b2c3d4e5f6A7B", "q9Zx8Cv7Bn6Mq9Zx8Cv7Bn6M"];
    const keys: Readonly<Record<string, string>> = {
      lines: [begin(), ...body, end()].join("\n"),
      crlf: [begin("RSA "), ...body, end("RSA ")].join("\r\n"),
      yaml: ["key: |", `  ${begin("EC ")}`, ...body.map((l) => `  ${l}`), `  ${end("EC ")}`].join("\n"),
      escaped: JSON.stringify({ key: [begin(), ...body, end()].join("\n") }),
      slashes: JSON.stringify([begin(), `MC4CAQAw/${body[0]}`, end()].join("\n")).replaceAll("/", "\\/"),
      joined: [`const k = "${begin()}\\n" +`, ...body.map((l) => `  "${l}\\n" +`), `  "${end()}";`].join("\n"),
      encrypted: [begin("RSA "), "Proc-Type: 4,ENCRYPTED", ["DEK-Info: AES", "-128-CBC,00112233445566778899AABBCCDDEEFF"].join(""), "", ...body, end("RSA ")].join("\n"),
      comment: [begin(), ...body, end()].map((l) => `// ${l}`).join("\n"),
      continued: [`const char *k = "${begin()}\\n\\`, ...body.map((l) => `${l}\\n\\`), `${end()}";`].join("\n"),
      bytes: [`k = (b"${begin()}\\n"`, ...body.map((l) => `     b"${l}\\n"`), `     b"${end()}")`].join("\n"),
      echoed: [begin(), ...body, end()].map((l) => `echo "${l}" >> key.pem`).join("\n"),
      html: [begin(), ...body, end()].join("<br>"),
      narrow: [begin(), ...body.join("").match(/.{1,32}/g)!, end()].join("\n"),
      afterMarker: [`const HEADER = "${begin()}";`, begin(), ...body, end()].join("\n"),
    };
    const between = `import { x } from "packages/server/src/modules/auth/providers/remote";\nconst digest = "${"0a1b2c3d".repeat(8)}";`;
    const mentions: Readonly<Record<string, string>> = {
      header: `if (pem.includes("${begin("RSA ")}")) return;`,
      stripped: `pem.replace("${begin()}", "").replace("${end()}", "")`,
      constants: `const A = "${begin()}";\n${between}\nconst B = "${end()}";`,
      docs: [begin(), "...", end()].join("\n"),
    };
    const scan = (text: string) => {
      const dir = initTempGitRepo();
      try {
        writeFileSync(join(dir, "a.txt"), `first line\n${text}\n`);
        spawnSync("git", ["add", "a.txt"], { cwd: dir });
        const ctx = { cwd: dir, subjectSha: "0".repeat(40), actor: "test", changedFiles: [], env: process.env };
        return runZeroInternalLeakCheck({}, ctx).evidence;
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    };
    const findings = (texts: Readonly<Record<string, string>>) =>
      Object.entries(texts).map(([name, text]) => `${name}: ${(scan(text).diagnostics ?? []).map((d) => d.line).join()}`);
    expect(findings(keys)).toEqual([
      "lines: 2", "crlf: 2", "yaml: 3", "escaped: 2", "slashes: 2", "joined: 2", "encrypted: 2", "comment: 2",
      "continued: 2", "bytes: 2", "echoed: 2", "html: 2", "narrow: 2", "afterMarker: 3",
    ]);
    expect(findings(mentions)).toEqual(Object.keys(mentions).map((name) => `${name}: `));
    expect(JSON.stringify(scan(begin() + body.join("\n") + end()))).not.toContain(body[0]!.slice(0, 20));
  });
});
