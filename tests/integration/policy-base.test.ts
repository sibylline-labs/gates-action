import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { base64UrlEncode, canonicalJson, sha256, sha256Base64Url, utf8Encode } from "../../src/core/canonical";
import { evaluateGates, type EvaluateGatesOptions } from "../../src/runner/evaluate";
import { p1363ToDer } from "../fixtures/der";

setDefaultTimeout(30_000);

const POLICY = `schema: gates-policy@2
receipts:
  path: .gates/receipts
  jwks_path: .gates/jwks.json
  expected_org_id: org_acme
surfaces:
  auth: { class_taxonomy: docs/auth.md }
rules:
  - id: auth
    when: { paths: [src/auth.ts] }
    require: [{ receipt: adversarial-review, allow_skipped: false }]
`;
const WIDER = POLICY.replace("src/auth.ts", "src/other.ts");
const PULL = 7;
const PR_KEY = `PR-${PULL}`;
const PR_SCOPE = "mandate:surface:widen?surface=gates-policy&work_ref=github:acme/repo/pull/7";
const PR_ENV = { PATH: process.env.PATH, GITHUB_REPOSITORY: "acme/repo", GITHUB_REF: "refs/pull/7/merge" };

let root: string;
let signer: CryptoKeyPair;
let stranger: CryptoKeyPair;

const newPair = async (): Promise<CryptoKeyPair> =>
  (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"])) as CryptoKeyPair;
const publicJwk = async (pair: CryptoKeyPair): Promise<Record<string, string>> => {
  const jwk = (await crypto.subtle.exportKey("jwk", pair.publicKey)) as Record<string, string>;
  return { kty: "EC", crv: "P-256", x: jwk.x!, y: jwk.y! };
};
const sign = async (pair: CryptoKeyPair, bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array> =>
  new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, pair.privateKey, bytes));
const es256 = async (pair: CryptoKeyPair, bytes: Uint8Array<ArrayBuffer>): Promise<string> => base64UrlEncode(await sign(pair, bytes));

async function stamp(pair: CryptoKeyPair, scope: string, org = "org_acme", rootId = "root_1"): Promise<Record<string, string>> {
  const ids = { use_id: "use_1", root_id: rootId, scope, chain_digest: "digest" };
  const claims = { ...ids, mandate_id: "mnd_1", org_id: org };
  const signed = `${base64UrlEncode(utf8Encode(JSON.stringify({ alg: "ES256", typ: "mandate-use+jws", kid: "v1" })))}.${base64UrlEncode(utf8Encode(JSON.stringify(claims)))}`;
  return { id: "mnd_1", ...ids, attestation: `${signed}.${await es256(pair, utf8Encode(signed))}` };
}

/** With `grant`, the root signs that broader scope and its holder narrows it to `scope` in one link. */
async function offlineProof(pair: CryptoKeyPair, scope: string, grant?: string): Promise<unknown> {
  const terms = { iat: 1760000000, exp: 1999999999, max_depth: 0, max_uses: 1, scopes: [scope] };
  const holder = { cnf: { jwk: await publicJwk(pair) }, max_depth: 1 };
  const request = { request_id: "req_1", ...terms, ...(grant !== undefined ? { ...holder, scopes: [grant] } : {}) };
  const link = [{ alg: "ES256", typ: "mandate-link+jws" }, { ...terms, parent_digest: await sha256Base64Url(canonicalJson(request)) }]
    .map((part) => base64UrlEncode(utf8Encode(JSON.stringify(part)))).join(".");
  const authData = new Uint8Array(37);
  authData.set(await sha256("gates.example"), 0);
  authData[32] = 0x05;
  const clientData = utf8Encode(
    JSON.stringify({ type: "webauthn.get", challenge: await sha256Base64Url(canonicalJson(request)), origin: "https://gates.example" }),
  );
  const signed = new Uint8Array([...authData, ...(await sha256(clientData))]);
  return {
    version: "mandate-proof@1",
    root: {
      request,
      public_key_jwk: await publicJwk(pair),
      webauthn: { rpId: "gates.example", authenticatorData: base64UrlEncode(authData), clientDataJSON: base64UrlEncode(clientData), signature: base64UrlEncode(p1363ToDer(await sign(pair, signed))) },
    },
    links: grant !== undefined ? [`${link}.${await es256(pair, utf8Encode(link))}`] : [],
  };
}

function git(cwd: string, ...args: ReadonlyArray<string>): void {
  const res = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd, encoding: "utf8" });
  if (res.status !== 0) throw new Error(res.stderr);
}
function put(dir: string, files: Readonly<Record<string, unknown>>): void {
  for (const [path, value] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), typeof value === "string" ? value : JSON.stringify(value));
  }
}

/** A repo whose `main` carries POLICY, checked out on a branch with `edit` committed. */
async function pullRequest(edit: Readonly<Record<string, unknown>>, basePolicy: string | null = POLICY, baseFiles: Readonly<Record<string, unknown>> = {}): Promise<string> {
  const dir = mkdtempSync(join(root, "repo-"));
  git(dir, "init", "-q", "-b", "main");
  put(dir, {
    ...(basePolicy !== null ? { "gates.yaml": basePolicy } : {}),
    ".gates/jwks.json": { keys: [{ ...(await publicJwk(signer)), kid: "v1" }] },
    "docs/auth.md": "## AU1: One\n\nBody.\n",
    "src/auth.ts": "export const auth = 1;\n".repeat(20),
    ".gates/receipts/empty.json": [],
    "README.md": "readme\n",
    ...baseFiles,
  });
  git(dir, "add", ".");
  git(dir, "commit", "-qm", "base");
  git(dir, "checkout", "-qb", "change");
  put(dir, edit);
  git(dir, "add", ".");
  git(dir, "commit", "-qm", "change", "--allow-empty");
  return dir;
}

const evaluate = (cwd: string, extra: Partial<EvaluateGatesOptions> = {}) =>
  evaluateGates({ cwd, policyPath: "gates.yaml", baseRef: "main", issue: PR_KEY, actor: "ci", env: PR_ENV, ...extra });
const summary = async (cwd: string, extra: Partial<EvaluateGatesOptions> = {}) =>
  (await evaluate(cwd, extra)).attestations.map((a) => `${a.check_id}:${a.verdict}:${a.evidence.diagnostics?.[0]?.code ?? "-"}`);

beforeAll(async () => {
  mkdirSync(join(process.cwd(), ".scratch"), { recursive: true });
  root = mkdtempSync(join(process.cwd(), ".scratch", "policy-base-"));
  signer = await newPair();
  stranger = await newPair();
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("integration/policy-base", () => {
  // admits: integration: the rules must be read from the base commit through real git; reading the working tree lets a PR drop the rule that covers its own diff.
  test("judges a PR by the base policy and fails a widening closed", async () => {
    const dir = await pullRequest({ "gates.yaml": WIDER, "src/auth.ts": "changed\n" });
    expect(await summary(dir)).toEqual(["policy/monotone:fail:policy_widened", "receipt/adversarial-review:fail:receipt_missing"]);
    expect((await evaluate(dir)).verdict).toBe("fail");
  });

  // admits: integration: tightening and unrelated diffs must stay free, and a repo adopting its first policy has no base to compare; a false positive here blocks every consumer.
  test("passes tightening, unrelated and first-adoption PRs without a waiver", async () => {
    const tighter = await pullRequest({
      "gates.yaml": POLICY.replace("[src/auth.ts]", "[src/auth.ts, gates.yaml]"),
      "docs/auth.md": "## AU1: One\n\nBody.\n\n## AU2: Two\n\nBody.\n",
    });
    expect(await summary(tighter)).toEqual(["policy/monotone:pass:-"]);
    expect(await summary(await pullRequest({ "README.md": "edited\n" }))).toEqual([]);
    expect(await summary(await pullRequest({ "gates.yaml": POLICY }, null))).toEqual([]);
  });

  // admits: boundary-io: git reports a rename as its new path only, quotes non-ASCII paths, and answers nothing for an unknown ref; each one used to empty the match set and pass.
  test("a rename, a non-ASCII path and an unreadable base cannot empty the match set", async () => {
    const renamed = await pullRequest({});
    renameSync(join(renamed, "src/auth.ts"), join(renamed, "src/moved.ts"));
    git(renamed, "add", ".");
    git(renamed, "commit", "-qm", "rename");
    expect(await summary(renamed)).toEqual(["receipt/adversarial-review:fail:receipt_missing"]);

    const accented = await pullRequest({ "src/clé.ts": "x\n" }, POLICY.replace("src/auth.ts", "src/clé.ts"));
    expect(await summary(accented)).toEqual(["receipt/adversarial-review:fail:receipt_missing"]);

    await expect(evaluate(renamed, { baseRef: "no-such-ref" })).rejects.toMatchObject({ code: "policy_base_unresolved" });
  });

  // admits: integration: a policy that becomes a symlink keeps its path while its later edits land elsewhere, out of the comparison's sight.
  test("a policy replaced by a symlink fails closed", async () => {
    const dir = await pullRequest({ "elsewhere.yaml": POLICY });
    rmSync(join(dir, "gates.yaml"));
    symlinkSync("elsewhere.yaml", join(dir, "gates.yaml"));
    git(dir, "add", ".");
    git(dir, "commit", "-qm", "link");
    expect(await summary(dir)).toContain("policy/monotone:fail:policy_widened");
  });

  // admits: integration: a waiver is only as good as its trust anchor and scope; each refused row is a proof an agent could produce or replay without a human approving this PR's widening.
  test("accepts only a waiver signed under the base trust anchors for this pull request", async () => {
    const dir = await pullRequest({ "gates.yaml": WIDER });
    const verdictFor = async (proof: unknown, cwd = dir): Promise<string> => {
      put(cwd, { "waiver.json": proof });
      return (await evaluate(cwd, { waiverProofPath: "waiver.json" })).attestations.find((a) => a.check_id === "policy/monotone")!.verdict;
    };
    expect(await verdictFor(await stamp(signer, PR_SCOPE))).toBe("waived");
    expect(await verdictFor(await offlineProof(signer, PR_SCOPE))).toBe("waived");
    expect(await verdictFor(await stamp(signer, PR_SCOPE, "org_other"))).toBe("fail");
    expect(await verdictFor(await stamp(signer, PR_SCOPE.replace("pull/7", "pull/6")))).toBe("fail");
    expect(await verdictFor(await stamp(signer, PR_SCOPE.replace("github:acme/repo/pull/7", `linear:${PR_KEY}`)))).toBe("fail");
    expect(await verdictFor(await stamp(signer, "mandate:surface:widen?surface=gates-policy"))).toBe("fail");
    expect(await verdictFor(await stamp(signer, "mandate:gate:skip?gate=policy/monotone"))).toBe("fail");
    expect(await verdictFor(await stamp(signer, "mandate:role:tpm@3?work_ref=github:acme/repo/pull/7"))).toBe("fail");

    put(dir, { ".gates/jwks.json": { keys: [{ ...(await publicJwk(stranger)), kid: "v1" }] } });
    expect(await verdictFor(await stamp(stranger, PR_SCOPE))).toBe("fail");
    expect(await verdictFor(await offlineProof(stranger, PR_SCOPE))).toBe("fail");

    const anyOrg = (policy: string) => policy.replace("  expected_org_id: org_acme\n", "");
    const unpinned = await pullRequest({ "gates.yaml": anyOrg(WIDER) }, anyOrg(POLICY));
    expect(await verdictFor(await stamp(signer, PR_SCOPE), unpinned)).toBe("fail");
  });

  // admits: integration: whether a waiver holds depends on signed claims, the base commit's keys and the run's own pull request together; each refused row is a proof no person signed for this check on this change.
  test("waives a failed check only under an undelegated Mandate for that check and this pull request", async () => {
    const id = "receipt/adversarial-review";
    const scope = `mandate:gate:skip?gate=${id}&work_ref=github:acme/repo/pull/7`;
    const direct = (pair: CryptoKeyPair, signed: string, org?: string) => stamp(pair, signed, org, "mnd_1");
    const twoGates = POLICY.replace("allow_skipped: false }]", "allow_skipped: false }, { receipt: plan-review }]");
    const dir = await pullRequest({ "src/auth.ts": "changed\n" }, twoGates);
    const verdicts = async (proof: unknown, extra: Partial<EvaluateGatesOptions> = {}): Promise<ReadonlyArray<string>> => {
      put(dir, { "waiver.json": proof });
      return (await evaluate(dir, { waiverProofPath: "waiver.json", ...extra })).attestations.map((a) => `${a.check_id}:${a.verdict}`);
    };
    const waived = [`${id}:waived`, "receipt/plan-review:fail"];
    const refused = [`${id}:fail`, "receipt/plan-review:fail"];

    expect(await verdicts(await direct(signer, scope))).toEqual(waived);
    expect(await verdicts(await direct(signer, scope.replace("mandate:", "sr:us:mandate:")))).toEqual(waived);
    expect(await verdicts(await offlineProof(signer, scope))).toEqual(waived);
    expect(await verdicts(await direct(signer, scope.replace("gate:skip?gate", "gate:waive_evidence?requirement")))).toEqual(waived);

    expect(await verdicts(await offlineProof(stranger, scope))).toEqual(refused);
    expect(await verdicts(await direct(stranger, scope))).toEqual(refused);
    expect(await verdicts(await direct(signer, scope, "org_other"))).toEqual(refused);
    expect(await verdicts(await direct(signer, scope.replace("pull/7", "pull/6")))).toEqual(refused);
    expect(await verdicts(await direct(signer, `mandate:gate:skip?gate=${id}`))).toEqual(refused);
    expect(await verdicts(await direct(signer, "mandate:gate:skip?work_ref=github:acme/repo/pull/7"))).toEqual(refused);
    expect(await verdicts(await direct(signer, "mandate:role:tpm@3?work_ref=github:acme/repo/pull/7"))).toEqual(refused);
    expect(await verdicts(await direct(signer, `mandate:role:tpm@3?gate=${id}&work_ref=github:acme/repo/pull/7`))).toEqual(refused);
    expect(await verdicts(await stamp(signer, scope))).toEqual(refused);
    expect(await verdicts(await offlineProof(signer, scope, "mandate:role:tpm@3?work_ref=github:acme/repo/pull/7"))).toEqual(refused);

    expect(await verdicts(await direct(signer, scope), { baseRef: "", changedFiles: ["src/auth.ts"] })).toEqual(refused);
  });

  // admits: integration: whether a required Mandate counts depends on its signed claims, the policy's pins and the base commit's key file together; each refused row is a signer the policy does not trust.
  test("a required Mandate passes only under a key and organisation the policy pins", async () => {
    const scope = "mandate:exec:run?cmd=deploy";
    const keys = "jwks_path: .gates/jwks.json";
    const pins = `${keys}, expected_org_id: org_acme`;
    const policy = (receipts: string, rule = "", require = `{ mandate: "${scope}", proof_path: proof.json${rule} }`) =>
      `schema: gates-policy@2\npacks: [./pack.yaml]\nreceipts: { ${receipts} }\nrules:\n  - id: deploy\n    require: [${require}]\n`;
    const pack = `schema: check-pack@1\npack: release@1\nchecks:\n  - { id: release/deploy, kind: mandate-verify, proof_path: proof.json, required_scope: "${scope}" }\n`;
    const repo = (basePolicy: string) =>
      // The change lists its own signer; only the base ref's key file may count.
      publicJwk(stranger).then((jwk) => pullRequest({ ".gates/jwks.json": { keys: [{ ...jwk, kid: "v1" }] } }, basePolicy, { "pack.yaml": pack }));
    const outcomes = async (dir: string, extra: Partial<EvaluateGatesOptions> = {}): Promise<ReadonlyArray<string>> => {
      const out: Array<string> = [];
      for (const proof of [await offlineProof(signer, scope), await stamp(signer, scope), await offlineProof(stranger, scope), await stamp(stranger, scope), await stamp(signer, scope, "org_other")]) {
        put(dir, { "proof.json": proof });
        const att = (await evaluate(dir, extra)).attestations.find((a) => a.check_id.endsWith("/deploy"))!;
        out.push(att.verdict === "pass" ? "pass" : att.evidence.diagnostics![0]!.code);
      }
      return out;
    };
    const refused = "mandate_verification_failed";
    const unpinned = "mandate_pin_missing";
    const pinned = ["pass", "pass", refused, refused, refused];

    expect(await outcomes(await repo(policy(pins)))).toEqual(pinned);
    expect(await outcomes(await repo(policy("", `, ${pins}`)))).toEqual(pinned);
    expect(await outcomes(await repo(policy(pins, "", "release/deploy")))).toEqual(pinned);
    expect(await outcomes(await repo(policy(keys)))).toEqual(["pass", unpinned, refused, refused, unpinned]);
    expect(await outcomes(await repo(policy("")))).toEqual(Array(5).fill(unpinned));

    const outside = join(root, "outside.yaml");
    writeFileSync(outside, policy(pins));
    expect(await outcomes(await repo(policy(pins)), { policyPath: outside })).toEqual(pinned);
  });

  // admits: integration: a local receipt file is written by the PR itself, so its plain-text grant proves nothing; only the stamp inside it is signed.
  test("a surface-widen receipt approves a widening through its verified stamp, never its text grant", async () => {
    const receipt = {
      gate: "surface-widen", issue: PR_KEY, verdict: "PASS", actor: "someone", recorded_at: "2026-01-01T00:00:00.000Z",
      artifact: { sha256: "a".repeat(64) }, evidence: [], authorized: "A Human asked: widen it",
    };
    const dir = await pullRequest({ "gates.yaml": WIDER });
    const withReceipt = async (doc: unknown) => {
      put(dir, { [`.gates/receipts/${PR_KEY}.json`]: doc });
      return (await evaluate(dir)).attestations.find((a) => a.check_id === "policy/monotone")!.verdict;
    };
    expect(await withReceipt({ ...receipt, schema: "gate-receipt@v2" })).toBe("fail");
    expect(await withReceipt({ ...receipt, schema: "gate-receipt@v3", mandate: await stamp(stranger, PR_SCOPE) })).toBe("fail");
    expect(await withReceipt({ ...receipt, schema: "gate-receipt@v3", mandate: await stamp(signer, PR_SCOPE) })).toBe("waived");
  });

  // admits: integration: which copy of a pack judges a change depends on the base commit, the working tree and the policy's packs together.
  test("a pack named on the command line is read from the base ref, with its key files", async () => {
    const scope = "mandate:exec:run?cmd=deploy";
    const pack = (command: string, name = "local") =>
      `schema: check-pack@1\npack: ${name}@1\nchecks:\n  - { id: local/check, kind: shell, command: ["${command}"] }\n` +
      `  - { id: local/deploy, kind: mandate-verify, proof_path: proof.json, required_scope: "${scope}", jwks_path: .gates/jwks.json, expected_org_id: org_acme }\n`;
    const strangerKeys = { keys: [{ ...(await publicJwk(stranger)), kid: "v1" }] };
    const named = async (cwd: string, extra: Partial<EvaluateGatesOptions> = {}) => {
      const bundle = await evaluateGates({ cwd, packs: ["pack.yaml"], baseRef: "main", actor: "ci", env: PR_ENV, ...extra });
      return bundle.attestations.map((a) => `${a.check_id}:${a.verdict}`);
    };

    const edited = await pullRequest({ "pack.yaml": pack("true"), ".gates/jwks.json": strangerKeys }, null, { "pack.yaml": pack("false") });
    put(edited, { "proof.json": await stamp(stranger, scope) });
    expect(await named(edited)).toEqual(["local/check:fail", "local/deploy:fail"]);
    expect(await named(edited, { baseRef: "" })).toEqual(["local/check:pass", "local/deploy:pass"]);
    put(edited, { "proof.json": await stamp(signer, scope) });
    expect(await named(edited)).toEqual(["local/check:fail", "local/deploy:pass"]);
    expect(await named(edited, { packs: [join(edited, "pack.yaml")] })).toEqual(["local/check:fail", "local/deploy:pass"]);
    const alias = `${edited}-alias`;
    symlinkSync(edited, alias);
    expect(await named(edited, { packs: [join(alias, "pack.yaml")] })).toEqual(["local/check:fail", "local/deploy:pass"]);
    rmSync(join(edited, "pack.yaml"));
    expect(await named(edited)).toEqual(["local/check:fail", "local/deploy:pass"]);

    const outside = join(root, "outside-pack.yaml");
    writeFileSync(outside, pack("true"));
    expect(await named(edited, { packs: [outside] })).toEqual(["local/check:pass", "local/deploy:pass"]);

    // First adoption: the base holds no copy, so the change's own one judges, but it replaces nothing the base holds.
    const added = await pullRequest({ "new.yaml": pack("true") }, null, { "pack.yaml": pack("false") });
    put(added, { "proof.json": await stamp(signer, scope) });
    expect(await named(added, { packs: ["new.yaml"] })).toEqual(["local/check:pass", "local/deploy:pass"]);
    expect(await named(added, { packs: ["pack.yaml", "new.yaml"] })).toEqual(["local/check:fail", "local/deploy:pass"]);
    const policy = "schema: gates-policy@2\npacks: [pack.yaml]\nrules:\n  - id: all\n    require: [local/check]\n";
    const governed = await pullRequest({ "new.yaml": pack("true") }, policy, { "pack.yaml": pack("false") });
    expect(await named(governed, { packs: ["new.yaml"], policyPath: "gates.yaml", checkFilter: ["local/check"] })).toEqual(["local/check:fail"]);
  });

  // admits: integration: two packs share a key path and a check id here; the definition that runs decides both the keys and the pack reported.
  test("a check uses the keys and the name of the pack that defines it", async () => {
    const scope = "mandate:exec:run?cmd=deploy";
    const pack = (name: string, id: string) =>
      `schema: check-pack@1\npack: ${name}@1\nchecks:\n  - { id: ${id}, kind: mandate-verify, proof_path: proof.json, required_scope: "${scope}", jwks_path: .gates/jwks.json, expected_org_id: org_acme }\n`;
    const policy = (packs: string, id: string) => `schema: gates-policy@2\npacks: [${packs}]\nrules:\n  - id: all\n    require: [${id}]\n`;
    const keys = { keys: [{ ...(await publicJwk(stranger)), kid: "v1" }] };
    const base = { "held.yaml": pack("held", "held/deploy") };
    const change = { "gates.yaml": policy("new.yaml", "new/deploy"), "new.yaml": pack("new", "new/deploy"), "clash.yaml": pack("clash", "held/deploy"), ".gates/jwks.json": keys };
    const dir = await pullRequest(change, null, base);
    put(dir, { "proof.json": await stamp(stranger, scope) });
    const run = async (extra: Partial<EvaluateGatesOptions>) => (await evaluate(dir, extra)).attestations.map((a) => `${a.check_id}:${a.pack}:${a.verdict}`);
    expect(await run({ packs: ["held.yaml"] })).toEqual(["held/deploy:held@1:fail", "new/deploy:new@1:pass"]);
    put(dir, { "gates.yaml": policy("clash.yaml", "held/deploy") });
    expect(await run({ packs: ["held.yaml"] })).toEqual(["held/deploy:held@1:fail"]);

    // The check that names a key file reads it from the base; one that inherits the new policy's path reads the policy's own.
    const inherits = pack("rest", "rest/deploy").replace(", jwks_path: .gates/jwks.json", "");
    const both = `${pack("held", "held/deploy")}${inherits.split("\n")[3]}\n`;
    const adopting = `schema: gates-policy@2\nreceipts: { jwks_path: .gates/jwks.json }\nrules:\n  - id: none\n    when: { paths: [none] }\n    require: [rest/deploy]\n`;
    const shared = await pullRequest({ "gates.yaml": adopting, ".gates/jwks.json": keys }, null, { "held.yaml": pack("held", "held/deploy"), "rest.yaml": inherits, "both.yaml": both });
    put(shared, { "proof.json": await stamp(stranger, scope) });
    for (const packs of [["held.yaml", "rest.yaml"], ["both.yaml"]]) {
      expect((await summary(shared, { packs })).map((row) => row.split(":").slice(0, 2).join(":"))).toEqual(["held/deploy:fail", "rest/deploy:pass"]);
    }

    const shadow = "schema: check-pack@1\npack: shadow@1\nchecks:\n  - { id: policy/monotone, kind: shell, command: [\"true\"] }\n";
    const widened = await pullRequest({ "gates.yaml": WIDER, "shadow.yaml": shadow });
    expect(await summary(widened, { packs: ["shadow.yaml"] })).toEqual(["policy/monotone:fail:policy_widened"]);
  });

  // admits: boundary-io: git lists nothing below a symlinked directory or a submodule, which reads like a file the base does not have.
  test("a base pack or policy behind a symlink or submodule refuses the run", async () => {
    const pack = "schema: check-pack@1\npack: local@1\nchecks:\n  - { id: local/check, kind: shell, command: [\"true\"] }\n";
    const dir = await pullRequest({}, null, { "real/pack.yaml": pack, "real/gates.yaml": POLICY });
    git(dir, "checkout", "-q", "main");
    symlinkSync("real", join(dir, "linked"));
    symlinkSync("real/pack.yaml", join(dir, "pack.yaml"));
    git(dir, "add", "linked", "pack.yaml");
    git(dir, "commit", "-qm", "links");
    git(dir, "checkout", "-qB", "change");
    const refused = { code: "policy_base_unresolved" };
    git(dir, "update-index", "--add", "--cacheinfo", `160000,${"1".repeat(40)},vendored`);
    git(dir, "commit", "-qm", "submodule");
    git(dir, "branch", "-f", "main");
    put(dir, { "vendored/pack.yaml": pack });
    for (const ref of ["linked/pack.yaml", "pack.yaml", "vendored/pack.yaml"]) {
      await expect(evaluateGates({ cwd: dir, packs: [ref], baseRef: "main", env: PR_ENV })).rejects.toMatchObject(refused);
    }
    await expect(evaluate(dir, { policyPath: "linked/gates.yaml" })).rejects.toMatchObject(refused);
    // A built-in pack is not part of any change, so it needs no readable base.
    const builtin = await evaluateGates({ cwd: dir, packs: ["security-surface@1"], baseRef: "no-such-ref", env: PR_ENV });
    expect(builtin.verdict).toBe("pass");
  });

  // admits: boundary-io: git offers several merge-bases for a criss-cross history and prints only one, chosen by commit date.
  test("a history with more than one merge-base refuses the run until the base is merged in", async () => {
    const dir = await pullRequest({ "src/auth.ts": "changed\n" });
    git(dir, "branch", "first");
    git(dir, "checkout", "-q", "main");
    put(dir, { "src/auth.ts": "fixed\n" });
    git(dir, "commit", "-qam", "fix");
    git(dir, "branch", "fixed");
    git(dir, "merge", "-q", "-s", "ours", "-m", "main takes change", "first");
    git(dir, "checkout", "-q", "change");
    git(dir, "merge", "-q", "-s", "ours", "-m", "change takes fix", "fixed");
    const refused = { code: "policy_base_unresolved", message: expect.stringContaining("Merge main into the change") };
    await expect(evaluate(dir)).rejects.toMatchObject(refused);
    const outside = join(root, "outside-criss-cross.yaml");
    writeFileSync(outside, POLICY);
    await expect(evaluate(dir, { policyPath: outside })).rejects.toMatchObject(refused);
    git(dir, "merge", "-q", "-s", "ours", "-m", "merge main", "main");
    expect(await summary(dir)).toEqual(["receipt/adversarial-review:fail:receipt_missing"]);
  });

  // admits: boundary-io: git allows a newline in a file name and quotes the name unless asked for raw output.
  test("a file name with a newline matches the rule for its directory", async () => {
    const dir = await pullRequest({ "src/auth/a\nb.ts": "x\n" }, POLICY.replace("src/auth.ts", "src/auth/**"));
    const missing = ["receipt/adversarial-review:fail:receipt_missing"];
    expect(await summary(dir)).toEqual(missing);
    expect(await summary(dir, { baseRef: "" })).toEqual(missing);
  });

  // admits: integration: a pack's key file and the policy's share one path here; only a policy on the base ref may say whose waiver counts.
  test("a base pack's key file does not let a waiver count without a base policy", async () => {
    const pack =
      "schema: check-pack@1\npack: local@1\nchecks:\n  - { id: local/check, kind: shell, command: [\"false\"] }\n" +
      "  - { id: local/deploy, kind: mandate-verify, proof_path: none.json, jwks_path: .gates/jwks.json }\n";
    const dir = await pullRequest({ "gates.yaml": POLICY }, null, { "pack.yaml": pack });
    put(dir, { "waiver.json": await stamp(signer, "mandate:gate:skip?gate=local/check&work_ref=github:acme/repo/pull/7", "org_acme", "mnd_1") });
    const extra = { packs: ["pack.yaml"], waiverProofPath: "waiver.json", checkFilter: ["local/check"] };
    expect((await evaluate(dir, extra)).attestations.map((a) => a.verdict)).toEqual(["fail"]);
  });
});
