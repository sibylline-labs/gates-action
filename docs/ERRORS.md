# Error Codes Reference

Every error or refusal emitted by `gates` carries a stable snake-case code declared in `src/core/errors.ts`. Raw secret material is always scrubbed before printing.

### `invalid_arguments`
**Cause:** Unknown command, unknown flag, missing required option value, or neither `--pack` nor `--policy` (nor local `gates.yaml`) supplied.
**Fix:** Run `gates --help` or `gates eval --help` and supply valid flags.

### `policy_not_found`
**Cause:** The file passed to `--policy` does not exist.
**Fix:** Verify the relative path to `gates.yaml` or create a `gates-policy@2` file.

### `policy_too_large`
**Cause:** The `gates-policy@2` YAML/JSON file exceeds the 256 KiB input bound.
**Fix:** Split reusable checks into `check-pack@1` files and keep `gates.yaml` under 256 KiB.

### `policy_invalid`
**Cause:** The policy file failed strict YAML parsing (e.g. duplicate keys, syntax error) or violated the `gates-policy@2` schema.
**Fix:** Ensure `schema: gates-policy@2`, unique keys, valid `when` predicates, and non-empty `rules`.

### `policy_base_unresolved`
**Cause:** `--base` was given with a policy or a pack file, but the base ref, the merge-base, or a policy or pack file there could not be read (a shallow clone, an unknown ref, or a file that is a symlink, or is below a symlink or submodule, there), or the two branches have more than one merge-base because each was merged into the other. The run refuses, because an unread base would leave every path rule unmatched.
**Fix:** Check out with `fetch-depth: 0`, pass a ref that exists, and keep the policy and packs regular files, named by their real path. With more than one merge-base, merge the base branch into the change.

### `policy_widened`
**Cause:** The change makes the policy require less, or trust more, than the merge-base copy: a removed path, rule or requirement, a relaxed `allow_skipped` or `require_human_grant`, an edited class vocabulary, a new signing key, or an edit with no defined order such as check config. Each diagnostic names one.
**Fix:** Tighten instead, or supply a Mandate a person signed for this pull request. See [Policy changes are monotone](ARCHITECTURE.md#policy-changes-are-monotone).

### `pack_not_found`
**Cause:** A referenced local `check-pack@1` file does not exist.
**Fix:** Verify the file path in `gates.yaml` `packs:` or `--pack`.

### `pack_too_large`
**Cause:** A `check-pack@1` manifest exceeds the 256 KiB input bound.
**Fix:** Reduce inline scripts or split checks across focused packs under 256 KiB.

### `pack_invalid`
**Cause:** A `check-pack@1` file failed strict YAML parsing or schema validation (invalid `pack` ref, duplicate check IDs, or invalid check kind fields).
**Fix:** Ensure `schema: check-pack@1`, `pack: <name>@<major>`, unique `<pack>/<check>` IDs, and required fields per kind.

### `unknown_pack`
**Cause:** A policy rule or `--pack` argument named a pack that is neither built in nor found on disk.
**Fix:** Run `gates packs` to list built-in packs, or supply a valid path to a local `check-pack@1` file.

### `unknown_check`
**Cause:** A policy rule referenced a check ID not provided by any loaded pack.
**Fix:** Add the owning pack to `packs:` in `gates.yaml` or fix the check ID spelling.

### `attestation_invalid`
**Cause:** An attestation JSON document is missing required `gate-attestation@2` or `@3` fields, has an unknown `@3` field, or carries an invalid schema or `subject_sha`. A signed-record verifier also gives this for an `@2` record, which has no signature.
**Fix:** Regenerate the attestation using `gates eval --out <file>`.

### `attestation_tampered`
**Cause:** Recomputed `evidence_sha`, `attestation_sha`, or `bundle_sha` does not match the recorded digest.
**Fix:** Do not hand-edit emitted attestations; re-run `gates eval` to produce a fresh content-addressed bundle.

### `signature_invalid`
**Cause:** A `gate-attestation@3` signature, or the token or Mandate beside it, does not verify, or its signed claims are not about the record. A decision made on anything but a value from `verifySignedAttestation()` gives this too. When signing, the key or the signature could not be used.
**Fix:** Sign the check again. Do not edit, copy or re-serialise a verified record before asking `attestedSkip()`.

### `signer_untrusted`
**Cause:** The signature is well formed, but its signer has not earned the tier it claims: a key, issuer, organisation, workflow or root key that is not pinned, a run on an unprotected or pull request ref, or a Mandate without a `ci:attest` scope for this repository, pack and tier.
**Fix:** Pin the signer, or sign from a pinned workflow on a protected branch. See [Who is trusted](ARCHITECTURE.md#who-is-trusted).

### `expired`
**Cause:** The record is past its expiry, older than its tier allows, or dated in the future, or its token or Mandate was not valid when it was signed.
**Fix:** Run and sign the check again.

### `check_mismatch`
**Cause:** The record is for another check or pack.
**Fix:** Look records up by check ID and pack.

### `inputs_sha_mismatch`
**Cause:** A file the check reads, or the check's own definition, changed since the record was signed.
**Fix:** None needed: the check runs.

### `env_digest_mismatch`
**Cause:** The platform, a declared runtime's version or an allowlisted variable differs from the signed run.
**Fix:** None needed: the check runs. To share results, use the same runtime versions in both places.

### `tier_too_low`
**Cause:** The record is genuine, and its tier is below the one required.
**Fix:** Sign from a higher tier, or let the check run.

### `verdict_not_pass`
**Cause:** The record is genuine, and it says the check failed or was waived.
**Fix:** Fix the check. Only a pass can stand in for a run.

### `dirty_tree`
**Cause:** The working tree does not match `HEAD`, before or after the check ran, or the command did not start at the repository root. The message names the first difference.
**Fix:** Commit or remove the change, including files hidden by an untracked `.gitignore`. A check that writes into the tree must write to a path a tracked `.gitignore` covers. Ignore a cache by its directory (`.cache/`, not `.cache/*`), because a tool may write its own `.gitignore` inside.

### `inputs_unresolved`
**Cause:** A check's `inputs` could not be resolved: no `inputs`, a glob that matches nothing, a package outside the workspace, no lockfile, a dependency or link to files that are not tracked inputs, a runtime with no exact version, or another platform than declared.
**Fix:** Correct the declaration the message names. See [Declaring `inputs`](PACKS.md#declaring-inputs).

### `oidc_token_unavailable`
**Cause:** The job could not get an OIDC token from GitHub Actions.
**Fix:** Give the job `permissions: id-token: write`. Pull requests from forks cannot have it.

### `attestation_cache_unavailable`
**Cause:** The hosted cache, or the `jwks_url` key set, could not be read: HTTP 402, 429, 503 or another status, a timeout, a malformed reply, or the usage cap. Without `--require-cache` this is a warning and the checks run.
**Fix:** Check the URL, the token's `gates:read` scope and your plan, or drop `--require-cache` to fall back to running the checks.

### `attestation_upload_failed`
**Cause:** A warning: the hosted cache did not store the records this run signed. The run's verdict is unchanged.
**Fix:** Give the token `gates:attest`, and sign with a Mandate (`--sign-proof`): records signed with a GitHub OIDC token are refused.

### `check_failed`
**Cause:** A `shell` check exited non-zero or its executable could not be found.
**Fix:** Inspect the check's diagnostics/stderr output, fix the failing command, and re-run `gates eval`.

### `check_timeout`
**Cause:** A check exceeded its configured `timeout_ms` budget and was terminated.
**Fix:** Fix the hanging command or raise `timeout_ms` (up to 600000 ms) in the check definition.

### `ast_grep_unavailable`
**Cause:** An `ast-grep` check was requested, but the `ast-grep` binary is not installed on `PATH`.
**Fix:** Install `ast-grep` on the machine or CI runner before invoking `gates eval`.

### `http_url_invalid`
**Cause:** An `http-probe` or onboarding probe URL was malformed or used insecure `http://` against a non-loopback host without `allow_insecure_http: true`.
**Fix:** Use an `https://` URL (or loopback `http://127.0.0.1` / `http://localhost` for local testing).

### `http_probe_failed`
**Cause:** An `http-probe` request errored, returned an unexpected status code, missed `expect_body_contains`, matched `forbid_body_contains`, or failed `expect_json_fields`.
**Fix:** Inspect the reported HTTP status and diagnostics and verify the target endpoint responds cleanly.

### `mandate_proof_missing`
**Cause:** A `mandate-verify` check or `mandate:<scope>` policy rule could not find a proof file or environment variable.
**Fix:** Supply `--mandate-proof <file>` or configure `proof_path` / `proof_env`.

### `mandate_pin_missing`
**Cause:** A `mandate:<scope>` rule or `mandate-verify` check has no trusted key set, or was given a `MandateStamp` with no organisation pinned.
**Fix:** Set `receipts.jwks_path` in the policy, and `receipts.expected_org_id` for stamps, or set `jwks_path` and `expected_org_id` on the rule or check. See [Keys a required Mandate trusts](ARCHITECTURE.md#keys-a-required-mandate-trusts).

### `mandate_verification_failed`
**Cause:** Cryptographic verification of the `mandate-proof@1` bundle or `MandateStamp` failed (invalid signature, a root signature not in DER form, a field this version does not know, a key not in the pinned key set, another organisation, expired, widened delegation, wrong RP ID/origin, or required scope not covered).
**Fix:** Check that the signer's key is listed in the pinned `jwks_path`, then obtain a fresh, unexpired Mandate proof whose leaf scopes cover the required scope and expected RP ID/origin.

### `cli_binary_missing`
**Cause:** `launch-readiness/public-cli-parity` could not find a declared `package.json` `bin` file on disk or `--help` failed to execute.
**Fix:** Build the package before running `gates eval` (so `dist/` binaries exist), or configure `package_dir` / `command` in `gates.yaml`.

### `cli_parity_failed`
**Cause:** A fenced shell code block in `README.md` or `docs/**/*.md` invoked a CLI verb or flag absent from the built binary's `--help` and subcommand usage output.
**Fix:** Either implement the missing verb/flag in the CLI or correct the documentation snippet so docs match shipped behavior.

### `clean_room_failed`
**Cause:** `launch-readiness/clean-room-install` failed during `npm pack`, archive bin verification, stripped-env `npm install --ignore-scripts`, or smoke command execution.
**Fix:** Verify the package builds cleanly, includes all `bin` and runtime files in `package.json` `files`, and runs with zero ambient environment variables.

### `internal_leak_detected`
**Cause:** `launch-readiness/zero-internal-leak` found a forbidden issue-tracker key, internal domain, private path, forbidden term, or secret literal in tracked files, paths, or commit messages.
**Fix:** Remove the leaked reference or secret, rewrite unpublished commits if needed, or explicitly allowlist legitimate public prefixes in `gates.yaml`.

### `onboarding_url_missing`
**Cause:** `launch-readiness/zero-flag-onboarding` was marked `required: true` but no `url` or `--onboarding-url` was supplied.
**Fix:** Configure `url` under `config.launch-readiness/zero-flag-onboarding` in `gates.yaml` or pass `--onboarding-url`.

### `onboarding_probe_failed`
**Cause:** The unflagged onboarding HTTP smoke probe returned an error status or contained a flag-lockout marker.
**Fix:** Ensure a fresh external organization receives HTTP 200 onboarding with zero manual feature flags.

### `receipt_issue_missing`
**Cause:** A `receipt:<gate>` policy rule or `receipt-verify` check could not resolve an issue key from explicit configuration, `--issue`, the GitHub pull request event (`head.ref` / `title`), or the current git branch.
**Fix:** Pass `--issue <KEY>` (or `issue:` in `action.yml`), configure `issue:` in `gates.yaml`, or include the issue key (e.g. `ABC-123`) in the pull request branch or title.

### `receipt_source_missing`
**Cause:** No local receipt file/directory (`receipt_path`, `--receipts`, `receipts.path`) and no receipt store URL (`store_url`, `--receipt-store`, `receipts.store_url`, `GATES_RECEIPT_STORE_URL`) was configured for a receipt check.
**Fix:** Supply `--receipts <path>` for offline zero-SaaS JSON receipts, or configure `--receipt-store <url>` / `receipts.store_url` (or `token` in `action.yml`) for a hosted `gates-contract/v1` receipt store.

### `receipt_store_failed`
**Cause:** Fetching stored gate receipts from a hosted `gates-contract/v1` store failed due to a missing bearer token, non-200 HTTP response, disallowed redirect, network/timeout error, oversized body (> 8 MiB), or contract/issue mismatch.
**Fix:** Verify the store URL, supply a valid read bearer token in the configured env variable (`token_env`, `GATES_RECEIPT_TOKEN`, or `ERIS_YAKS_TOKEN`), and ensure the store responds with HTTP 200 `gates-contract/v1` JSON for the requested issue.

### `receipt_missing`
**Cause:** No valid stored `gate-receipt@v1`, `gate-receipt@v2`, or `gate-receipt@v3` record was found for the required `(issue, gate)` pair.
**Fix:** Record the required gate receipt before running `gates eval`, or verify the configured receipt file/store holds receipts for the target issue.

### `receipt_tampered`
**Cause:** A stored gate receipt failed integrity verification: malformed JSON/size cap exceeded, inline evidence SHA-256 mismatch, or gzip `artifact.copy` length/SHA-256 verification failure.
**Fix:** Do not hand-edit stored receipts; re-record a fresh receipt whose evidence and artifact digests match.

### `receipt_verdict_failed`
**Cause:** The latest stored receipt for the required `(issue, gate)` did not satisfy policy: verdict was `BLOCKING`, `SKIPPED` when `allow_skipped: false`, `SKIPPED` without an authorization grant or server-stamped mandate, or missing an explicit human grant when `require_human_grant: true`.
**Fix:** Resolve the blocking finding and record a new `PASS` receipt, or supply an authorized skip/human grant matching the policy rule.

### `linear_extension_invalid`
**Cause:** A `linear:extension` v1 payload or CLI `--agent`/`--model` value failed strict schema validation (unknown field, `version` other than `1`, empty `plugins`, `riskScore.level` outside integers `1..4`, non-40-hex `sha`, more than 8 `explanations` or `areas`, multi-line or `> 60`-char area `name`, or empty/`> 200`-char `explanation`, `agent`, or `model`).
**Fix:** Remove unknown fields and ensure risk levels (`1..4`), 40-hex commit `sha`, single-line `<= 60`-char area names, `<= 8` list items, and `<= 200`-char explanations/model strings conform to the `linear:extension` v1 schema.

### `v1_token_missing`
**Cause:** Hosted v1 mode was selected without setting the `token` input.
**Fix:** Pass `token: ${{ secrets.GATES_TOKEN }}` for hosted v1 mode, or set `pack:` / `policy:` for zero-SaaS v2 mode.

## Check diagnostic slugs

These appear as `diagnostics[].code` on a failed `security-surface@1` or `dst-coverage@1` check (they are not process exit codes).

### `ci-unreviewed-tag-deploy`
**Cause:** A workflow triggers on `push: tags` (or an unfiltered `push`) and contains a deploy/release/publish job that lacks a protected job-level `environment:`, or the workflow has no main-ancestry step such as `git merge-base --is-ancestor HEAD origin/main`. Anyone able to push a tag on an unreviewed commit can reach production.
**Fix:** Add `environment: <protected environment with required reviewers>` to every deploying job, and add a step that fails unless the tagged commit is an ancestor of `origin/main` (checkout with `fetch-depth: 0`).

### `ci-unprotected-secret-workflow`
**Cause:** A workflow triggered by `push` to anything other than a literal `main`/`master` allowlist, or by `pull_request`/`pull_request_target`, has a job that references `secrets.*` (other than `GITHUB_TOKEN`) or uses `secrets: inherit` without a job-level `environment:`. A throwaway branch can exfiltrate those secrets.
**Fix:** Move the secret-reading job behind a protected `environment:`, restrict the trigger to `branches: [main]`, or drop the secret from the job.

### `dst-input-unreadable`
**Cause:** The obligations file or the `dst-attestation@1` file passed to `dst-coverage/obligations-covered` is missing, outside the repository, over 1 MiB, not valid JSON, lacks `obligations[]` / `results[]`, or carries a record that is not a valid `pragma-dst-obligation@1` / `dst-attestation@1` document. The check cannot verify coverage and fails closed.
**Fix:** Regenerate both files (`pragma check --format json` for obligations, the DST runner for the attestation) and point `obligations` / `attestation` at them.

### `dst-obligation-missing`
**Cause:** An obligation has no result with the same `obligationId` in the attestation, so the property was never simulated for this change.
**Fix:** Run the DST suite so it emits a result for every obligation, then commit or upload the fresh attestation.

### `dst-seeds-insufficient`
**Cause:** An obligation's attestation result ran fewer seeds (`seedsRun`) than the obligation's `minSeedsCi`.
**Fix:** Re-run the DST suite with a seed budget of at least `minSeedsCi` for that obligation.

### `dst-commit-mismatch`
**Cause:** The attestation's `commitSha` is not the expected head commit (the `--sha` subject, or the `expected_sha` config), so the run is stale or was made for another commit.
**Fix:** Re-run the DST suite on the current head commit and publish the new attestation.

### `dst-status-not-pass`
**Cause:** An obligation's attestation result reports a `status` other than `pass`, or a duplicate result for the same obligation does.
**Fix:** Fix the violated invariant (replay it with the result's `shrunkCounterexample.reproCommand`) and re-run.

### `ci-workflow-unparseable`
**Cause:** A file under `.github/workflows/` is not valid YAML, has a non-mapping root, or exceeds 1 MiB, so the check cannot verify it and fails closed.
**Fix:** Repair the workflow file.

### `trust_invalid`

The `attestation_trust` file is not the documented shape. Fix the file on the base branch. No check is skipped until it parses.

### `trust_unpinned`

No signer is pinned by the base ref, so no record can be believed. Pass `--base`, and put `attestation_trust` in the policy on that ref.

### `not_attested`

No record for this check was supplied. Pass the records with `--skip-attested`, or let the check run.

### `no_skip_policy`

The policy does not allow this check to be skipped. Add `accept_attestation` to every requirement naming it. Only `shell` checks with `inputs` can be skipped.

### `signer_revoked`

The record's signer is listed in `revoked`. Sign again with a signer that is still trusted.

### `sampled_audit`

The check has a valid record and was picked to run anyway. Nothing to do. A re-run of a workflow run picks every audited check.

### `attestation_audit_mismatch`

A check picked for audit did not pass, although a signed record says it did. Treat the record as flaky or forged: find the cause before revoking or trusting its signer.
