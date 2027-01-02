# gates-action

Zero-SaaS **Composable Gates v2** engine, CLI (`gates eval`), and GitHub Action — plus full backwards compatibility for v1 (`eris gate ci`).

Drop in a check pack (`launch-readiness@1`) or a declarative policy (`gates.yaml`) in any repository with **zero external account, zero API token, and zero runtime install**.

## Three Orthogonal Primitives

1. **Attestation (`gate-attestation@2`)** — deterministic, content-addressed (`evidence_sha`, `attestation_sha`) JSON record over secret-redacted evidence, with lossless compatibility for `gate-receipt@v3`.
2. **Check Packs (`check-pack@1`)** — portable, declarative check bundles supporting `shell`, `ast-grep`, `http-probe`, `mandate-verify`, and `receipt-verify` checks. Ships with the flagship `launch-readiness@1` pack built in.
3. **Declarative Policy (`gates-policy@2` / `gates.yaml`)** — maps `when: { paths, labels, surface, branches, always }` rules to required packs, checks, cryptographic Mandate scopes (`mandate:<scope>`), or stored gate receipts (`receipt:<gate>`).

## Quickstart (Zero-SaaS v2)

### GitHub Action

```yaml
name: launch-readiness

on:
  pull_request:

permissions:
  contents: read

jobs:
  gates:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@11d5960a326750d5838078e36cf38b85af677262 # v4.4.0
        with:
          fetch-depth: 0
      - uses: sibylline-labs/gates-action@v2
        with:
          pack: launch-readiness@1
```

Or drive checks from a repository `gates.yaml`:

```yaml
      - uses: sibylline-labs/gates-action@v2
        with:
          policy: gates.yaml
```

No `token` or external account is required in v2 mode. The action runs directly on the runner's Node.js runtime (`>= 20`) from the bundled `dist/gates.mjs`, writes a Markdown summary table to `$GITHUB_STEP_SUMMARY`, and outputs `verdict`, `attestations-path`, and `attestations-sha`.

### Standalone CLI

```bash
# Run the built-in launch-readiness@1 pack locally
gates eval --pack launch-readiness@1

# Evaluate a gates.yaml policy and emit deterministic gate-attestation@2 JSON
gates eval --policy gates.yaml --format json --out attestations.json

# Evaluate stored gate-receipt requirements offline from a local JSON file or directory
gates eval --policy gates.yaml --issue ABC-123 --receipts .gates/receipts.json

# Emit a Markdown summary + linear:extension v1 (riskScore + onBehalfOf) PR comment
gates eval --pack launch-readiness@1 --format pr-comment --agent opencode --model gemini-4-neon

# Verify content-addressed digests on a recorded attestation bundle
gates verify-attestation attestations.json

# List built-in check packs
gates packs
```

## Flagship Pack: `launch-readiness@1`

Codifies four empirical public-launch checks into drop-in automation:

| Check | What it verifies |
| --- | --- |
| `launch-readiness/public-cli-parity` | Parses fenced shell CLI invocations in `README.md` and `docs/**/*.md` against the built binary's `--help` and subcommand usage tree; fails on undocumented or missing verbs/flags. |
| `launch-readiness/clean-room-install` | Packs an `npm pack` tarball, verifies declared `bin` files exist inside the archive, installs into an isolated empty directory under a stripped environment (`--ignore-scripts`), and executes smoke commands verbatim. |
| `launch-readiness/zero-internal-leak` | Fails closed on non-standard issue-tracker keys, internal domains, private paths, configurable forbidden terms, and secret literals across tracked files, paths, and commit messages. |
| `launch-readiness/zero-flag-onboarding` | Optional unflagged HTTP smoke probe verifying HTTP 200 onboarding with zero manual feature flags (`--onboarding-url` or `gates.yaml` config). |

## Declarative Policy (`gates.yaml`)

```yaml
schema: gates-policy@2
packs:
  - launch-readiness@1
config:
  launch-readiness/zero-flag-onboarding:
    url: https://app.example.com/onboarding
rules:
  - id: release-readiness
    when:
      paths: ["src/**", "bin/**", "README.md", "package.json"]
    require:
      - launch-readiness@1
```

## Skipping checks that already passed

A signed record can stand in for running a `shell` check whose inputs and environment have not changed. Nothing is skipped unless the base branch's policy says so (`accept_attestation`) and names whose signatures count (`attestation_trust`). See [ARCHITECTURE](docs/ARCHITECTURE.md#the-policy-opt-in).

```bash
# Sign each shell check that declares inputs (GitHub OIDC, or a key with --sign-proof)
gates eval --policy gates.yaml --base origin/main --sign-key ephemeral --out "$RUNNER_TEMP/attestations.json"

# Ask what would run, and why
gates plan --policy gates.yaml --base origin/main --skip-attested "$RUNNER_TEMP/attestations.json" --explain

# Run only what no record covers
gates eval --policy gates.yaml --base origin/main --skip-attested "$RUNNER_TEMP/attestations.json"
```

To keep skipped checks from booting a runner, plan first and fan out over the matrix:

```yaml
jobs:
  plan:
    runs-on: ubuntu-latest
    outputs:
      matrix: ${{ steps.gates.outputs.run-matrix }}
      count: ${{ steps.gates.outputs.run-count }}
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - uses: actions/download-artifact@v4   # however your records arrive
        with: { name: attestations, path: "${{ runner.temp }}/attestations" }
      - uses: sibylline-labs/gates-action@v2
        id: gates
        with:
          mode: plan
          policy: gates.yaml
          base-ref: origin/${{ github.base_ref }}
          attestations-in: ${{ runner.temp }}/attestations
  checks:
    needs: plan
    if: needs.plan.outputs.count != '0'
    runs-on: ubuntu-latest
    strategy:
      matrix: ${{ fromJSON(needs.plan.outputs.matrix) }}
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      # Run the one check. Passing the records again lets a sampled re-run report a mismatch.
      - uses: actions/download-artifact@v4
        with: { name: attestations, path: "${{ runner.temp }}/attestations" }
      - uses: sibylline-labs/gates-action@v2
        with:
          policy: gates.yaml
          base-ref: origin/${{ github.base_ref }}
          check: ${{ matrix.check }}
          attestations-in: ${{ runner.temp }}/attestations
```

## Hosted attestation cache (optional)

Signed records can also be stored in and looked up from a hosted cache. Nothing is sent unless you name both the URL and the token:

```bash
gates eval --policy gates.yaml --base origin/main --sign-key ephemeral \
  --api-url https://api.sibylline.group --token-env GATES_TOKEN
```

```yaml
      - uses: sibylline-labs/gates-action@v2
        with:
          policy: gates.yaml
          base-ref: origin/${{ github.base_ref }}
          api-url: https://api.sibylline.group
          token: ${{ secrets.GATES_TOKEN }}
```

- A lookup needs `gates:read`; storing what `--sign-key` signed needs `gates:attest`.
- When an audit re-run does not pass although a record says it did, the run tells the server so, signed or not, which also needs `gates:attest`. A refused report only warns. A job without a token, such as one for a fork, reports nothing and keeps the annotation.
- A cached record is verified here like a file: it skips a check only when the base branch's `accept_attestation` and `attestation_trust` accept it. A Mandate-signed one also needs `mandate.repository` to be the repository being checked.
- When the cache cannot be read (HTTP 402, 429, 503, a timeout, any other failure) the run warns `attestation_cache_unavailable` and runs the checks. `--require-cache` exits 1 instead.
- A failed upload warns `attestation_upload_failed` and does not fail the run. The hosted service does not accept records signed with a GitHub OIDC token; sign with a Mandate (`--sign-proof`) to share them.

## Hosted Gates v1 Compatibility (`eris gate ci`)

Existing v1 workflows keep working; in a private repository, add the `pull-requests: read` permission shown below. When `token` is provided without `pack` or `policy`, the action installs [eris](https://github.com/sibylline-labs/eris) (verifying `SHA256SUMS`) and executes `eris gate ci`:

```yaml
name: gates

on:
  pull_request:
    types: [opened, synchronize, reopened, edited, ready_for_review]

permissions:
  contents: read
  pull-requests: read

jobs:
  gates:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@11d5960a326750d5838078e36cf38b85af677262 # v4.4.0
        with:
          fetch-depth: 0
      - uses: sibylline-labs/gates-action@v1
        with:
          token: ${{ secrets.GATES_TOKEN }}
```

`eris gate ci` lists the open pull requests with the job's own token, which needs `pull-requests: read` in a private repository.

## Inputs & Outputs

### v2 Inputs (Zero-SaaS)

| Input | Required | Default | Description |
| --- | --- | --- | --- |
| `pack` | no | `""` | Built-in pack (e.g. `launch-readiness@1`) or local `check-pack@1` path (comma-separated). |
| `policy` | no | `""` | Path to a `gates-policy@2` file (e.g. `gates.yaml`). |
| `mode` | no | `auto` | Execution mode: `auto`, `v2`, or `v1`. |
| `working-directory` | no | `.` | Directory to evaluate in v2 mode. |
| `attestations-out` | no | `""` | Path to write the canonical `gate-attestation@2` JSON bundle. |
| `pr-comment-out` | no | `""` | Path to write a Markdown summary + `linear:extension` v1 PR comment file. |
| `agent` | no | `""` | Agent ID (`claude`, `codex`, `linear`, `pi`, `opencode`, or custom) for `linear:extension` `onBehalfOf` attribution. |
| `model` | no | `""` | Optional model identifier (`<= 200` chars) for `linear:extension` `onBehalfOf` attribution (requires `agent`). |
| `onboarding-url` | no | `""` | Optional URL for `launch-readiness/zero-flag-onboarding`. |
| `mandate-proof` | no | `""` | Optional path to a `mandate-proof@1` or `MandateStamp` JSON file. Its signer must be listed in the policy's `receipts.jwks_path`. |
| `waiver-proof` | no | `""` | Optional path to a Mandate that waives one failed check on this pull request. Needs `base-ref` and a base policy with `receipts.jwks_path`. |
| `receipts` | no | `""` | Optional path to a local JSON file or directory of stored gate receipts. |
| `issue` | no | `""` | Optional issue key for receipt checks (defaults to PR branch/title or git branch). |
| `base-ref` | no | `""` | Optional git base ref. Its policy and packs judge the change, [widening that policy fails](docs/ARCHITECTURE.md#policy-changes-are-monotone), and path rules match the diff from it. Needs `fetch-depth: 0`. |
| `labels` | no | `""` | Comma-separated PR labels for policy matching. |
| `surface` | no | `""` | Comma-separated surface tags for policy matching. |
| `check` | no | `""` | Comma-separated check IDs to run. |
| `attestations-in` | no | `""` | Signed records that may skip checks (needs `base-ref`). |
| `sign-key` | no | `""` | Private JWK file or `ephemeral`: sign shell checks with inputs. |

### v2 Outputs

| Output | Description |
| --- | --- |
| `verdict` | Overall verdict (`pass` or `fail`). |
| `attestations-path` | File path of the emitted `gate-attestation@2` bundle. |
| `attestations-sha` | Content-addressed SHA-256 of the canonical attestation bundle. |
| `pr-comment-path` | File path of the emitted Markdown + `linear:extension` v1 PR comment. |
| `run-matrix`, `run-count` | Plan mode: the matrix of checks to run, and its size. |
| `skipped-checks`, `sampled-checks` | Plan mode: JSON arrays of check IDs. |
| `plan-sha` | Plan mode: SHA-256 of the plan. |

### Hosted Inputs (v1 `eris gate ci` & v2 Hosted Receipt Store)

| Input | Required | Default | Description |
| --- | --- | --- | --- |
| `token` | v1 only | `""` | Gates service token with `gates:read` scope (used in v1 mode, and in v2 mode when a policy requires hosted gate receipts). |
| `api-url` | no | `""` | Base URL of the Gates API; `https://api.sibylline.group` when empty (v1 mode, and v2 hosted receipt fallback). Set it with `token` to turn on the [hosted attestation cache](#hosted-attestation-cache-optional). |
| `require-cache` | no | `"false"` | Fail the run when the hosted cache cannot be read, instead of running the checks. |
| `eris-version` | no | `""` | `eris` release tag to install (empty installs latest). |
| `eris-repository` | no | `sibylline-labs/eris` | GitHub repository carrying `eris` releases. |
| `eris-token` | no | `${{ github.token }}` | Token used to read releases of `eris-repository`. |
| `registry` | no | `.claude/surfaces.yml` | Path to the surfaces registry. |

## Documentation

- [Documentation Index](docs/README.md)
- [Architecture & Wire Schemas](docs/ARCHITECTURE.md)
- [Check Packs & `launch-readiness@1`](docs/PACKS.md)
- [Error Codes Reference](docs/ERRORS.md)
- [Repository Layout](docs/dev/LAYOUT.md)

## License and Security

Apache License 2.0, see [LICENSE](LICENSE) and [NOTICE](NOTICE). Report security vulnerabilities privately as described in [SECURITY.md](SECURITY.md).
