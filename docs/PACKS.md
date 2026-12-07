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
    required_scope: "mandate:work:admin?work_ref=github:acme/repo"
    expected_rp_id: "example.com"
```
