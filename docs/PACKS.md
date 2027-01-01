# Check Packs & `launch-readiness@1`

## Built-in Pack: `launch-readiness@1`

Run all four checks with zero configuration:

```bash
gates eval --pack launch-readiness@1
```

Or filter to specific checks:

```bash
gates eval --pack launch-readiness@1 --check launch-readiness/public-cli-parity --check launch-readiness/zero-internal-leak
```

### Configuration Keys in `gates.yaml`

```yaml
schema: gates-policy@2
packs:
  - launch-readiness@1
config:
  launch-readiness/public-cli-parity:
    package_dir: packages/core       # optional; auto-discovered for single publishable workspace
    doc_files: ["README.md"]         # optional; defaults to README.md + docs/**/*.md
  launch-readiness/clean-room-install:
    package_dir: packages/core       # optional
    offline: true                    # optional; defaults to true when dependencies is empty
    smoke_commands:
      - ["mycli", "--version"]
      - ["mycli", "--help"]
  launch-readiness/zero-internal-leak:
    forbidden_prefixes: ["PROJ"]     # matched in addition to non-standard [A-Z]{2,6}-\d+ keys
    allowed_prefixes: ["CUSTOM"]     # extra public acronym prefixes to allow
    forbidden_domains: ["internal.example"]
    forbidden_paths: ["private-notes/"]
    forbidden_terms: ["internal-codename"]
    allow_paths: ["docs/examples.md"]
    scan_history: true               # scans last 200 commit messages (subject + body + trailers)
  launch-readiness/zero-flag-onboarding:
    url: https://app.example.com/onboarding
    required: false                  # when false and url unset, check skips cleanly
    expect_status: [200]
    expect_body_contains: ["Sign in"]
    forbid_body_contains: ["feature flag required", "waitlist only"]
```

## Built-in Pack: `security-surface@1`

Static checks over `.github/workflows/*.{yml,yaml}` (no network, no execution):

```bash
gates eval --pack security-surface@1
```

| Check | Fails when |
|---|---|
| `security-surface/ci-unreviewed-tag-deploy` | a workflow deploys on `push: tags` without a protected job-level `environment:` and a `git merge-base --is-ancestor` main-ancestry step |
| `security-surface/ci-unprotected-secret-workflow` | a job triggered by arbitrary branch `push` or `pull_request` reads the `secrets` context in any form, such as `secrets.X`, `secrets['X']` or `toJSON(secrets)` (not `GITHUB_TOKEN` alone), without a protected `environment:` |

The checks see that an `environment:` is declared, not whether the environment has required reviewers; configure protection in repository settings. A workflow that cannot be parsed fails closed. Diagnostic slugs are documented in [ERRORS.md](./ERRORS.md).

## Built-in Pack: `dst-coverage@1`

Cross-checks `pragma-dst-obligation@1` obligations against a `dst-attestation@1` run (no network, no execution):

```bash
gates eval --pack dst-coverage@1
```

| Check | Fails when |
|---|---|
| `dst-coverage/obligations-covered` | an obligation has no attestation result, ran fewer than `minSeedsCi` seeds, the attestation `commitSha` is not the expected head SHA, or a result's `status` is not `pass` |

Config (via policy `config:`):

| Key | Default | Meaning |
|---|---|---|
| `obligations` | `dst/obligations.json` | JSON with an `obligations[]` array (the `pragma check --format json` output) or a bare array |
| `attestation` | `dst/attestation.json` | a `dst-attestation@1` document, bare or under an `attestation` key |
| `expected_sha` | the evaluated subject SHA | the commit the attestation must be bound to |

Paths resolve inside the repository. A missing, oversized, malformed, or wrong-schema input fails closed. Diagnostic slugs are documented in [ERRORS.md](./ERRORS.md).

## Authoring a Custom `check-pack@1`

Create a local YAML file (e.g. `checks/security.yaml`) and load it via `--pack ./checks/security.yaml` or `gates.yaml` `packs:`:

```yaml
schema: check-pack@1
pack: repo-security@1
description: Custom repository security checks
checks:
  - id: repo-security/typecheck
    kind: shell
    command: ["bun", "run", "typecheck"]
    timeout_ms: 60000

  - id: repo-security/no-eval
    kind: ast-grep
    inline_rules: |
      id: no-eval
      language: TypeScript
      severity: error
      message: Avoid dynamic eval
      rule:
        pattern: eval($$$)
    paths: ["src"]

  - id: repo-security/health
    kind: http-probe
    url: https://status.example.com/health
    expect_status: [200]

  - id: repo-security/release-mandate
    kind: mandate-verify
    proof_path: .gates/release-mandate.json
    jwks_path: .gates/jwks.json        # or receipts.jwks_path in gates.yaml; one is required
    required_scope: "mandate:work:admin?work_ref=github:acme/repo"
    expected_rp_id: "example.com"

  - id: repo-security/plan-reviewed
    kind: receipt-verify
    gate: plan-review
    receipt_path: .gates/receipts.json
    allow_skipped: false
```

### Declaring `inputs`

A `shell` check can declare what it reads, so a [signed result](ARCHITECTURE.md#4-gate-attestation3-signed-addressed-by-inputs) can be matched to a later commit with the same inputs. `gates eval` runs the check as before; a version of `gates` that does not know `inputs` ignores it.

```yaml
  - id: unit/app
    kind: shell
    run: bun test packages/app
    inputs:
      workspace_package: packages/app
      paths: ["scripts/test-setup.ts", "fixtures/**", "!fixtures/tmp/**"]
      env_profile:
        runtime: [bun, node]
        os_arch: linux-x64
        env_allowlist: [TZ, NODE_ENV]
```

| Key | Meaning |
|---|---|
| `workspace_package` | A JavaScript or TypeScript workspace directory. Adds the package, every workspace package it reaches, local paths (`file:`, `link:`, `portal:`, `./x`), the root package's own dependencies, overrides and catalogs, the lockfile, root config files such as `tsconfig*.json` and `bunfig.toml`, and patches. A local or `workspace:` dependency that cannot be found is refused, as is a workspace pattern with `[...]` or `(...)`. |
| `paths` | Globs over tracked files. A glob that matches nothing is refused. Use this for other languages, with their lockfile listed. |
| `env_profile.runtime` | Required. Programs whose exact `--version` the result depends on. |
| `env_profile.os_arch` | Refuse to sign on any other platform. |
| `env_profile.env_allowlist` | Variables the check may see. `env_allowlist` on the check is added to it. |

One of `workspace_package` or `paths` is required. A symbolic link counts only when the files behind it are inputs too. An unknown key is refused.

## Requiring Stored Gate Receipts in `gates.yaml`

Express multi-stage receipt workflows directly in `gates-policy@2` using `receipt:<gate>` shorthand or object rules. Supply receipts locally with `--receipts` / `receipts.path` (zero-SaaS), or point at a read-only `gates-contract/v1` store via `--receipt-store` / `receipts.store_url` (or `action.yml` `token` + `api-url`):

```yaml
schema: gates-policy@2
receipts:
  path: .gates/receipts.json         # or store_url: https://api.example.com + token_env: GATES_READ_TOKEN
rules:
  - id: workflow-gates
    when:
      always: true
    require:
      - receipt:understand-scope
      - receipt:premise-gate
      - receipt:plan-review
      - receipt:final-gates
  - id: high-risk-signoff
    when:
      paths: ["src/auth/**"]
    require:
      - receipt: door-signoff
        require_human_grant: true
        allow_skipped: false
```
