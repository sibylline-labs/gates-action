# Architecture & Wire Schemas

Composable Gates v2 separates CI enforcement into three orthogonal, zero-SaaS primitives that run identically on a developer laptop or inside GitHub Actions (`Node >= 20` or `Bun`).

## 1. `gate-attestation@2`

Every executed check emits a deterministic, content-addressed JSON record:

```json
{
  "schema": "gate-attestation@2",
  "subject_sha": "69af4dddb953a4e8bebcbaead6fa68ef1a8d2363",
  "check_id": "launch-readiness/public-cli-parity",
  "pack": "launch-readiness@1",
  "verdict": "pass",
  "evidence_sha": "<sha256-hex of canonicalJson(evidence)>",
  "attestation_sha": "<sha256-hex of canonicalJson(core fields)>",
  "actor": "github-actions[bot]",
  "evidence": {
    "kind": "check-output",
    "summary": "Verified 4 documented CLI invocation(s) across 1 doc file(s)"
  }
}
```

### Invariants

- **Deterministic canonical JSON**: keys are recursively sorted in UTF-16 code-point order with no whitespace (`src/core/canonical.ts`). Non-deterministic timestamps or wall-clock timings are omitted from hashed fields so repeated runs over identical inputs yield identical digests.
- **Redact before hash**: `redactDeep()` scrubs PEM blocks, JWTs, cloud/provider keys, Mandate/bearer handles, Authorization headers, connection strings, URL query secrets, and sensitive object-key values before computing `evidence_sha` and `attestation_sha`.
- **Self-verifiable**: `gates verify-attestation <file>` recomputes `evidence_sha`, `attestation_sha`, and `bundle_sha` offline and exits non-zero on any mismatch.
- **Lossless `gate-receipt@v3` bridge**: `fromGateReceiptV3()` and `toLegacyVerdict()` map legacy `PASS|AMENDED|BLOCKING|SKIPPED` receipts and `MandateStamp` fields into `gate-attestation@2` without data loss.

## 2. `check-pack@1`

A declarative YAML or JSON manifest defining reusable atomic checks:

- `shell`: executes argv array (`command: [...]`, `shell: false`) or explicit `run:` via `bash -euo pipefail -c` with bounded timeout and output cap (256 KiB).
- `ast-grep`: runs `ast-grep scan --json=stream` with `config`, `rule`, or `inline_rules` and surfaces structured diagnostics.
- `http-probe`: performs HTTPS-by-default HTTP checks (loopback allowed for local testing), manual redirect handling that strips credentials on cross-origin redirects, 1 MiB response cap, status/body/forbidden-marker assertions.
- `mandate-verify`: pure WebCrypto verification of Mandate Spec v1 Tier 1 offline proofs (`mandate-proof@1` WebAuthn ES256 + monotonic delegation chains) and Tier 2 `MandateStamp` ES256 JWKS attestations. Both count only under a pinned key (see [Keys a required Mandate trusts](#keys-a-required-mandate-trusts)).
- `receipt-verify`: verifies stored `gate-receipt@v1`/`v2`/`v3` records (never accepting `gate-attestation@2` in place of a receipt) from either a zero-SaaS local JSON file/directory or a read-only `gates-contract/v1` HTTP receipt store (`GET /v1/gates/receipts?issue=<KEY>`), enforcing latest-receipt-wins ordering, inline evidence SHA-256 checks, bounded gzip `artifact.copy` verification, forged-mandate refusal, optional Tier-2 `MandateStamp` JWKS verification, and per-run listing caching.

## 3. `gates-policy@2` (`gates.yaml`)

Maps repository context (`changedFiles`, `labels`, `surfaces`, `branch`) to required packs, individual checks, Mandate scopes, or stored gate receipts:

- Predicates inside `when` combine via logical **AND** (`paths`, `labels`, `surface`, `branches`); values inside an array combine via logical **OR** (with `!negation` support in globs).
- Matched rules union their requirements, deduplicate by `check_id`, merge duplicate `receipt:<gate>` requirements monotonically (`allow_skipped: false` and `require_human_grant: true` dominate; conflicting sources fail closed), record sorted `rule_ids`, and execute checks in lexicographical `check_id` order.
- Optional top-level `receipts:` sets shared defaults (`path` or `store_url`, `token_env`, `issue`, `jwks_path`) for `receipt:<gate>` rules, and its `jwks_path`, `expected_org_id` and `expected_issuer` also apply to `mandate:<scope>` rules and `mandate-verify` checks; raw `token` literals are forbidden in YAML.
- Unknown packs, unknown check IDs, duplicate YAML keys, or oversized manifests (> 256 KiB) fail closed.
- A failed check becomes `waived` only under a Mandate for that check on that change, supplied via `--waiver-proof` (see [Waiving a failed check](#waiving-a-failed-check)).

### Keys a required Mandate trusts

A `mandate:<scope>` rule or a `mandate-verify` check passes only under a key the policy pins:

```yaml
schema: gates-policy@2
receipts:
  jwks_path: .gates/jwks.json    # trusted public keys (a JWKS file)
  expected_org_id: org_acme      # organisation a MandateStamp must name
rules:
  - id: deploy
    when: { paths: ["infra/**"] }
    require:
      - mandate: "mandate:work:admin?work_ref=github:acme/repo"
        proof_path: .gates/deploy-mandate.json
```

- `jwks_path`, `expected_org_id` and `expected_issuer` can also be set on the rule or check, where they replace the `receipts` value.
- An offline `mandate-proof@1` counts only when its root public key is listed in the key set. Its root signature must be in DER form, as passkeys produce, and a proof with a field this version does not know, at any level, is refused as `invalid_structure`. A `MandateStamp` must be signed by a listed key and name the pinned organisation, because one issuer key set can sign for many. Its token must be of type `mandate-use+jws`, and a stamp or token with a field this version does not know is refused as `malformed`.
- With no key set, or no organisation for a stamp, the check fails with `mandate_pin_missing`.
- With `--base <ref>`, a key file inside the repository is read from `<ref>`, also when the policy itself is kept outside the repository. Without `--base`, or when `<ref>` has no policy yet, it is read from the working tree, as is a key file outside the repository.
- With `--base <ref>`, a pack passed with `--pack` is read from `<ref>` too, with the key files it names (see [Packs named on the command line](#packs-named-on-the-command-line)).

### Waiving a failed check

`--waiver-proof <file>` waives one check on one pull request. The Mandate's signed scope must be `mandate:gate:skip?gate=<check_id>&work_ref=<ref>` or `mandate:gate:waive_evidence?requirement=<check_id>&work_ref=<ref>`, where `<ref>` is `github:<owner>/<repo>/pull/<n>` (or `linear:<issue>` when `--issue` is a tracker key).

- It is verified against `receipts.jwks_path` as the base ref holds it. A run with no `--base`, or a base policy with no `jwks_path`, accepts no waiver.
- A `MandateStamp` also needs `receipts.expected_org_id` in the base policy, because one issuer key set can sign for many organisations.
- An offline `mandate-proof@1` counts only when its root public key is listed in that key set.
- The Mandate must be held directly from the person who signed it. A delegated one is refused, including any that a `role:tpm` holder narrows to the exact scope.

### Policy changes are monotone

With `--base <ref>` (action input `base-ref`), a change cannot lower the bar it is judged by:

- Rules, packs, check config, receipt defaults and signing-key files (`jwks_path`) are read from `<ref>`. A repository whose `<ref>` has no policy yet is judged by the change's own policy, as is a policy file kept outside the repository.
- The change's copy is compared with the merge-base. Any difference emits a `policy/monotone` attestation: tightening passes, widening fails with `policy_widened`. When nothing differs, no attestation is added.
- A base that cannot be read, a history with more than one merge-base, or a policy or pack that `<ref>` holds as a symlink or below a symlink or submodule, fails with `policy_base_unresolved`.

| Tighter | Wider |
| --- | --- |
| Add a path, tag, rule, requirement or pack check | Remove or replace one |
| Drop a `when` condition or a `!negation` | Add one, or disable a rule with `always: false` |
| Set `allow_skipped: false` or `require_human_grant: true` | Relax either |
| Pin `jwks_path`, `expected_org_id` or `expected_issuer` where none was set | Change or remove one; add a signing key |
| Append whole `## <ID>: <title>` classes to a vocabulary | Edit, delete or symlink a vocabulary |
| | Any change to a receipt source, issue, `token_env`, existing check definition or its config |

Declare each surface's class vocabulary so it is compared too:

```yaml
surfaces:
  auth:
    class_taxonomy: docs/dev/surfaces/auth.md
```

A widening passes only under a Mandate whose signed scope names this act and this change: `mandate:surface:widen?surface=gates-policy&work_ref=github:<owner>/<repo>/pull/<n>` (or `linear:<issue>` when `--issue` is a tracker key). Supply it with `--waiver-proof`, or as the stamp on a `surface-widen` receipt; a receipt's plain-text `authorized` field is not enough. It is verified against the base ref's `receipts.jwks_path`:

- A `MandateStamp` also needs `receipts.expected_org_id` in the base policy, because one issuer key set can sign for many organisations.
- An offline `mandate-proof@1` counts only when its root public key is listed in that key set.

The comparison covers the policy, its packs, vocabularies and signing keys. It does not read scripts or rule files that a check runs: protect those with a path rule.

### Packs named on the command line

With `--base <ref>`, a pack passed with `--pack` (action input `pack`) follows the same rule:

- A pack file inside the repository is read from `<ref>`, and so is every key file inside the repository that it names.
- A pack `<ref>` does not hold yet is judged by the change's own copy. If it defines a check that the policy or another named pack also defines, the other definition is used.
- A pack file outside the repository is read from disk, with its key files inside the repository read from `<ref>`. Built-in packs need no base.
- An edit to the pack is not reported as `policy/monotone`. List the pack in the policy to have its changes compared.

## 4. `gate-attestation@3` (signed, addressed by inputs)

`gate-attestation@2` says what a check found on one commit. `gate-attestation@3` also says which inputs and environment it saw, so the result can stand for a later commit that changes neither. `gates eval --sign-key` makes these records, and `gates plan` and `gates eval --skip-attested` act on them where the policy allows. `gates plan --json` gives each such check its `inputs_sha` and `env_digest`, so a runner that keeps its key outside the checkout can build the record itself.

### The record

- **`inputs_sha`**: SHA-256 of canonical JSON `{ schema: "gate-inputs@1", check, files }`. `check` is the check's definition. `files` is a list of `[path, git file mode, git blob id]` entries sorted by path in UTF-16 code units. The mode is there because a `chmod` leaves the blob id unchanged. An empty list, a repeated path or a path outside the repository is refused.
- **`env_digest`**: SHA-256 of canonical JSON `{ schema: "gate-env@1", os_arch, runtimes, env }`. `os_arch` is a normalised pair such as `linux-x64`; kernel and distribution versions are left out. `runtimes` holds the exact version of each runtime the check declares. `env` holds each allowlisted variable, with `null` for unset.
- **`attestation_sha`** covers the record except its times, evidence body and signature. The signed claims bind `signed_at` and `expires_at` as `iat` and `exp`.
- **`signature.jws`** is a compact ES256 JWS with `typ: "gate-attestation+jws"`.
- **`signature.credential`** shows whose key signed: `{ kind: "oidc-token@1", token, jwk }` or `{ kind: "mandate-proof@1", proof }`. It is absent when the verifier already pins the key.

### Who is trusted

`verifySignedAttestation(raw, trust)` derives the tier from the credential and the keys in `trust`. The record's own `runner_class` has to agree and grants nothing. A part missing from `trust` trusts nobody, and anything unverified is `tier-d`, which never skips.

| Tier | Earned by | Oldest accepted record |
| --- | --- | --- |
| `tier-a:hermetic-sandbox` | A key in the pinned issuer key set, with the pinned `iss` and `org_id`, and a `demeter_run_id` claim | 7 days |
| `tier-b:oidc-runner` | A GitHub Actions OIDC token from a pinned workflow on a protected ref, or a Mandate from an `adminRootKeys` root with `tier=tier-b` | 7 days |
| `tier-c:local-delegated` | A `mandate-proof@1` from an `enrolledRootKeys` root with `tier=tier-c` | 24 hours |

- **OIDC**: the token's audience is the [RFC 9278](https://www.rfc-editor.org/rfc/rfc9278) thumbprint URI of the signing key, so it is useless with any other key or service. `repository` and `job_workflow_ref` must equal one pin exactly, and a pin names `refs/heads/` or `refs/tags/`, never a pull request ref or a pattern. The run's ref must be protected (`ref_protected`), its event must be `push`, `schedule` or `workflow_dispatch`, and its `sha` must be the record's `subject_sha`.
- **A pull request run never earns Tier-B**, even when it calls a pinned reusable workflow: the pull request's code runs in the job that can ask for the token. On a branch with no protection, `ref_protected` is `"false"` and Tier-B is out of reach.
- **A workflow shared from another repository**: the token does not say whether that workflow's own ref is protected, so the pin vouches for it. A run on any protected branch of `repository` may call it, so protect only branches whose code is reviewed.
- **Mandates**: the scope is `ci:attest?repo=<owner/name>&pack=<pack>&tier=<tier>`, with exactly these three parameters, and `<pack>` written `name:major` (pack `fixture@1` is `pack=fixture:1`). A scope that leaves one out or adds another grants nothing. An offline Mandate cannot be revoked, so its root may last at most 8 hours.
- Tokens and Mandates are judged at the time the record says it was signed, because a token lives five minutes. A stolen key can backdate a record to when its Mandate was live, and the maximum age bounds how long that works.

### Skipping

`attestedSkip(verified, target)` compares the check, pack, both digests, minimum tier and verdict. `VerifiedSignedAttestation` and `AttestedSkip` are branded types that only `src/core/attestation-verify.ts` makes; `rules/gates-skip-requires-verified-brand.yml` refuses casts and hand-written skips elsewhere, and a run-time registry refuses copies. Code that acts on a skip must ask `isAttestedSkip()`.

### Signing

`attestCheck()` runs a `shell` check that declares [`inputs`](PACKS.md#declaring-inputs) and signs the result, pass or fail.

- The files, their modes and the list of files must equal `HEAD` before and after the run. `git status` misses edits hidden by index flags, local excludes, local git config, a restored timestamp or an untracked `.gitignore`, so the files themselves are listed and hashed, and only an ignore rule that `HEAD` holds may excuse an extra file. Submodules and clean filters such as Git LFS cannot be sealed this way and are refused.
- The check sees `PATH`, `HOME` and the variables it allowlists. The locale is fixed.
- The signer is built after the run, so a token does not expire while the check works.

What this does not see: files a tracked `.gitignore` covers (`node_modules` included, so sign from a fresh install), a program on `PATH` that `runtime` does not name, an import that reaches outside the declared inputs, and an edit made and undone while the check runs.

`tests/attested-ci/` holds test-only authorities. `rules/no-test-imports.yml` keeps them out of `src/` and `bin/`.

### The policy opt-in

A check is skipped only when **every** requirement naming it carries `accept_attestation`:

```yaml
attestation_trust: .gates/trust.json
rules:
  - id: units
    require:
      - check: unit/app
        accept_attestation:
          min_tier: tier-b          # default
          max_age_seconds: 86400    # optional, shorter than the tier's own limit
          sample_rerun_rate: 0.05   # default 0
          no_skip: false            # default
```

Requirements on one check merge to the strictest value of each field. A rule tagged `auth`, `secrets`, `migrations`, `signing` or `billing` in `when.surface` is refused if it accepts `tier-c`, and a run given one of those with `--surface` requires at least `tier-b`. Adding or loosening `accept_attestation`, or changing `attestation_trust` or the file it names, is a widening under `--base`.

The trust file is `{ org_id?, issuer?, oidc?, mandate?, revoked? }`, shaped as `AttestationTrust`; `revoked` lists record digests, Mandate chain or root digests, or issuers. It is read from the base ref. **Without `--base`, or when the base ref has no policy, nothing is skipped.** No flag supplies a signer.

### Preflight

Every check is decided before any check runs. A verified failing record for the same inputs outweighs any pass. Each check that runs has one reason: `not_attested`, `no_skip_policy`, `trust_unpinned`, `inputs_sha_mismatch` (with up to ten changed paths, when the attested commit is in the clone), `env_digest_mismatch`, `tier_too_low`, `verdict_not_pass`, `expired`, `signer_revoked`, `signer_untrusted`, `signature_invalid`, `attestation_tampered`, `attestation_invalid`, `sampled_audit`, `dirty_tree` or `inputs_unresolved`. See [ERRORS](ERRORS.md).

An untracked file that no tracked `.gitignore` covers makes the tree dirty, and that includes downloaded records: keep them outside the checkout or ignore their directory.

### Audit sampling

The coin is `HMAC-SHA256(seed, check_id, inputs_sha, subject_sha)`, with a seed made from `GITHUB_RUN_ID`, `GITHUB_RUN_ATTEMPT` and the optional `GATES_AUDIT_SEED` secret. The commit alone cannot make a seed. Outside a CI run, and on any re-run of a workflow run, every check with a sample rate above 0 runs, so a re-run is never a second draw. A sampled check that does not pass while a signed record says it did fails the run with `attestation_audit_mismatch`. A new push is a new workflow run and a new draw.

### Hosted cache

`--api-url` with `--token` (or `--token-env`) adds a source of records; it adds no way to trust one.

- After the inputs of each skippable check are hashed, one `POST /v1/gates/attestations/lookup` per 100 checks asks for them. A hit's record joins the local ones and passes the same verification, revocation list, age and audit sample. A `verdict_not_pass` answer runs the check whatever else is held.
- An audit mismatch is sent to `POST /v1/gates/attestations` as `gate-audit-mismatch@1`: the check, pack, commit, inputs and environment digests and the prior record's digest. It is unsigned, stores nothing and skips nothing.
- The bearer goes only to `--api-url` (`https`, or loopback `http`); a redirect is refused and no environment variable is read unless `--token-env` names it.
- A record names no repository, so a Mandate-signed record from the cache counts only when the trust file's `mandate.repository` equals `GITHUB_REPOSITORY`, or the `origin` remote outside Actions.
- `attestation_trust` `issuer` may give `jwks_url` instead of `jwks`. It is read once per run, without the bearer, and only when the cache is configured; an offline run makes no request and trusts no issuer named that way.
- `gates eval --sign-key` posts the records it signed to `POST /v1/gates/attestations`.

## 5. v1 & v2 Coexistence in `action.yml`

`scripts/resolve-mode.sh` selects mode cleanly from env-passed action inputs (zero `${{ inputs.* }}` shell interpolation):

- `v2` mode runs when `mode: v2`, or `pack` / `policy` is set, or `token` is empty and `gates.yaml` exists. It executes `node "$GITHUB_ACTION_PATH/dist/gates.mjs" eval` directly with zero `eris` install; when `policy` is paired with `token` (and no local `receipts` path is set), `scripts/run-v2.sh` passes `api-url` as the fallback hosted receipt-store URL so `receipt:<gate>` policies run directly in v2 mode. When the `api-url` input is set as well as `token`, it also passes `--api-url` for the [hosted attestation cache](#hosted-cache).
- `v1` mode preserves the exact `scripts/install-eris.sh` + `eris gate ci` pipeline for existing callers passing `token` without `pack`/`policy`, failing closed if `token` is empty. The step sets `GH_TOKEN` to the job's token, which `eris` uses to list open pull requests.

## 6. `linear:extension` v1 PR Comment Formatter

`src/core/linear-extension.ts` implements Linear Reviews' open `linear:extension` v1 protocol as a pure, zero-dependency module:

- `validateLinearExtension()` and `formatLinearExtension()` enforce exact field whitelists and bounds (`version: 1`, optional `visible: boolean`, `onBehalfOf` with single-line `agent` + optional `model <= 200`, and `riskScore` with integer `level` `1..4`, optional 40-hex `sha`, optional `override: boolean`, `<= 8` `explanations` `<= 200` chars, and `<= 8` `areas` with single-line `name <= 60` chars, integer `level` `1..4`, and optional `explanation <= 200` chars), failing closed with `linear_extension_invalid` on any unknown field or out-of-range value.
- HTML comment serialization escapes `--(!?)>` sequences inside JSON strings as `--$1\u003e` so `-->` or `--!>` inside check explanations can never close the `<!-- linear:extension {...} -->` wrapper while preserving exact `JSON.parse` round-trip equality.
- `attestationsToRiskScore()` maps `GateAttestationBundle` or `GateAttestationV2[]` verdicts (`pass`, `waived`, `fail`), `mandate_proof` status, and user-impact levels into prioritized, secret-redacted `riskScore` areas (`<= 8` with `+K additional checks` roll-up) and explanations.
- `gates eval` exposes `--format pr-comment`, `--pr-comment <file>`, `--linear-extension`, `--agent <name>`, and `--model <name>` (and `action.yml` exposes `pr-comment-out`, `agent`, `model`, and output `pr-comment-path`).
