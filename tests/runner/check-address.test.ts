import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { parseCheckPackYaml, type ShellCheckDefinition } from "../../src/core/check-pack";
import { addressCheck, addressedRun } from "../../src/runner/check-address";
import { githubOidcSigner } from "../../src/runner/github-oidc";
import { createSigningKey } from "../../src/core/attestation-sign";
import { jwkThumbprintUri } from "../../src/core/attestation-credential";
import { FakeOidcProvider } from "../attested-ci/fakes";

let repo: string;
const git = (...args: string[]): void => {
  const res = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { cwd: repo, encoding: "utf8" });
  if (res.status !== 0) throw new Error(res.stderr);
};
const write = (path: string, text: string): void => {
  mkdirSync(dirname(join(repo, path)), { recursive: true });
  writeFileSync(join(repo, path), text);
};
const commit = (): void => {
  git("add", "--all", "--", ".");
  git("commit", "-q", "-m", "x");
};
const check = (paths: ReadonlyArray<string>, profile: Record<string, unknown> = {}): ShellCheckDefinition => ({
  id: "unit/app",
  kind: "shell",
  command: ["true"],
  inputs: { paths, env_profile: { runtime: ["git"], ...profile } },
});

beforeEach(() => {
  mkdirSync(join(process.cwd(), ".scratch"), { recursive: true });
  repo = mkdtempSync(join(process.cwd(), ".scratch", "address-"));
  git("init", "-q");
  write("src/run.sh", "true\n");
  write("shared/data.txt", "1\n");
  commit();
});
afterEach(() => rmSync(repo, { recursive: true, force: true }));

describe("runner/check-address", () => {
  // admits: boundary-io: git keeps the blob id across a chmod, so only a real commit shows the mode reaching the digest.
  test("a committed chmod changes inputs_sha, and an unrelated commit does not", async () => {
    const before = await addressCheck(repo, check(["src/**"]));
    write("README.md", "unrelated\n");
    commit();
    const unrelated = await addressCheck(repo, check(["src/**"]));
    expect([unrelated.inputs_sha, unrelated.env_digest]).toEqual([before.inputs_sha, before.env_digest]);
    expect(unrelated.subject_sha).not.toBe(before.subject_sha);
    chmodSync(join(repo, "src/run.sh"), 0o755);
    commit();
    const after = await addressCheck(repo, check(["src/**"]));
    expect(after.files[0]!.blob_sha).toBe(before.files[0]!.blob_sha);
    expect(after.inputs_sha).not.toBe(before.inputs_sha);
  });

  // admits: boundary-io: a link's blob holds only a path, so the digest would miss an edit to the file behind it.
  test("refuses a link to files that are not inputs, a dead glob, another platform and a missing runtime", async () => {
    symlinkSync("../shared", join(repo, "src/link"));
    commit();
    const refused = (definition: ShellCheckDefinition) => expect(addressCheck(repo, definition)).rejects.toMatchObject({ code: "inputs_unresolved" });
    await refused(check(["src/**"]));
    expect((await addressCheck(repo, check(["src/**", "shared/**"]))).files).toHaveLength(3);
    await refused(check(["src/**", "shared/**", "typo/**"]));
    await refused(check(["shared/**"], { os_arch: process.platform === "linux" ? "darwin-arm64" : "linux-x64" }));
    await refused(check(["shared/**"], { runtime: ["no-such-runtime"] }));
  });

  // admits: boundary-io: git reads a path that starts with a quotation mark as quoted, and would hash another file in its place.
  test("sees an edit to a file whose name is quoted", async () => {
    write('"q"', "same\n");
    write("q", "same\n");
    commit();
    git("update-index", "--assume-unchanged", '"q"');
    write('"q"', "edited\n");
    await expect(addressCheck(repo, check(["src/**"]))).rejects.toMatchObject({ code: "dirty_tree" });
  });

  // admits: boundary-io: from a subdirectory git lists only the untracked files below it, so a dirty tree would look clean.
  test("refuses a subdirectory of the repository", async () => {
    write("stray.txt", "");
    await expect(addressCheck(join(repo, "src"), check(["src/**"]))).rejects.toThrow("not the repository root");
  });

  // admits: boundary-io: YAML is untyped, and a misspelt key would silently leave a file out of the digest.
  test("reads inputs from a pack and refuses unknown keys, other kinds and signing variables", () => {
    const pack = (inputs: string, kind = "kind: shell\n    run: bun test") =>
      parseCheckPackYaml(`schema: check-pack@1\npack: unit@1\nchecks:\n  - id: unit/app\n    ${kind}\n    inputs: ${inputs}\n`);
    const env = "env_profile: { runtime: [bun, node], os_arch: linux-x64, env_allowlist: [TZ] }";
    expect(pack(`{ workspace_package: packages/app, paths: ["src/**", "!src/x"], ${env} }`).checks[0]).toMatchObject({
      inputs: { workspace_package: "packages/app", paths: ["src/**", "!src/x"], env_profile: { runtime: ["bun", "node"], os_arch: "linux-x64", env_allowlist: ["TZ"] } },
    });
    const bad = [
      `{ path: ["src/**"], ${env} }`,
      `{ ${env} }`,
      '{ paths: ["src/**"] }',
      `{ paths: [], ${env} }`,
      `{ paths: ["../x"], ${env} }`,
      `{ workspace_package: "/etc", ${env} }`,
      '{ paths: ["src/**"], env_profile: { runtime: [] } }',
      '{ paths: ["src/**"], env_profile: { runtime: ["--help"] } }',
      '{ paths: ["src/**"], env_profile: { runtime: [bun], arch: x64 } }',
      '{ paths: ["src/**"], env_profile: { runtime: [bun], env_allowlist: [ACTIONS_ID_TOKEN_REQUEST_TOKEN] } }',
    ];
    for (const inputs of bad) expect(() => pack(inputs)).toThrow(expect.objectContaining({ code: "pack_invalid" }));
    const token = "ACTIONS_ID_TOKEN_REQUEST_TOKEN";
    expect(() => pack(`{ paths: ["src/**"], ${env} }`, `kind: shell\n    run: x\n    env_allowlist: [${token}]`)).toThrow("signing token");
    expect(() => addressedRun({ ...check(["src/**"]), env_allowlist: [token] }, {})).toThrow("signing token");
    expect(() => pack(`{ paths: ["src/**"], ${env} }`, "kind: http-probe\n    url: https://example.com")).toThrow("only for shell");
  });
});

describe("runner/github-oidc", () => {
  // admits: boundary-io: a real HTTP exchange: the audience must reach the runner encoded, and no failure may repeat the bearer.
  test("asks for a token bound to the key, and fails without repeating the bearer", async () => {
    const key = await createSigningKey();
    const provider = await FakeOidcProvider.create();
    const now = Math.floor(Date.now() / 1000);
    let seen: { audience: string | null; api: string | null; auth: string | null } | undefined;
    const server = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      fetch: async (req) => {
        const url = new URL(req.url);
        seen = { audience: url.searchParams.get("audience"), api: url.searchParams.get("api-version"), auth: req.headers.get("authorization") };
        if (url.pathname === "/moved") return Response.redirect("https://example.com/", 302);
        if (url.pathname === "/denied") return new Response("bearer-value", { status: 403 });
        return Response.json({ value: await provider.token(key, now, { sha: "c".repeat(40) }) });
      },
    });
    try {
      const env = (path: string) => ({ ACTIONS_ID_TOKEN_REQUEST_URL: `http://127.0.0.1:${server.port}${path}?api-version=2`, ACTIONS_ID_TOKEN_REQUEST_TOKEN: "bearer-value" });
      const signer = await githubOidcSigner(key, env("/token"));
      expect(signer).toMatchObject({ iss: FakeOidcProvider.ISS, runner_class: "tier-b:oidc-runner" });
      expect(seen).toEqual({ audience: await jwkThumbprintUri(key.jwk), api: "2", auth: "Bearer bearer-value" });
      for (const bad of [env("/moved"), env("/denied"), {}, { ...env("/token"), ACTIONS_ID_TOKEN_REQUEST_URL: "http://example.com/" }]) {
        const error = (await githubOidcSigner(key, bad).then(() => null, (e: unknown) => e)) as { code: string; message: string };
        expect(error.code).toBe("oidc_token_unavailable");
        expect(error.message).not.toContain("bearer-value");
      }
    } finally {
      server.stop(true);
    }
  });
});
