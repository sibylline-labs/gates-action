# CLAUDE.md

`gates-action` is an Apache-2.0 TypeScript repository shipping the zero-SaaS **Composable Gates v2** engine, the `gates` CLI (`dist/gates.mjs`), the built-in `launch-readiness@1` check pack, and the backwards-compatible composite GitHub Action (`action.yml`).

## Verification Commands

```bash
bun install --frozen-lockfile   # install dependencies respecting .npmrc
bun run build                   # bundle dist/gates.mjs (Node >= 20 action bundle) + lib bundles
bun run typecheck               # strict tsc --noEmit
bun run lint:ast-grep           # plane boundary, exec-ban, no-lookbehind, no-test-imports, and skip-brand rules + rule-tests
bun run lint:pragma      # pragma.ts architecture rules
bun run lint:shell              # shellcheck -S warning scripts/*.sh
bun run lint:hygiene            # 300-LOC ceiling, layout, docs/ERRORS.md parity, action.yml safety
bun run lint:scrub              # scan tree and full git history for private refs or leaked literals
bun run test:bun                # Bun unit, pack, and integration test suite
bun run test:node               # Node >= 20 smoke test over bundled dist/gates.mjs
bun run ci                      # run all gates end-to-end
```

## Architectural Rules

- **Strict four-plane layout under `src/`**:
  - `src/core/` — pure, runtime-agnostic schemas (`gate-attestation@2`, `gate-attestation@3`, `check-pack@1`, `gates-policy@2`), secret redactor, glob matcher, and WebCrypto verifiers for Mandate Spec v1 and signed `gate-attestation@3` records. A skip decision comes only from `attestedSkip()` (enforced by `rules/gates-skip-requires-verified-brand.yml`). Never imports Node built-ins (`node:*` / bare builtins) or higher planes (enforced by `rules/core-no-io-imports.yml`).
  - `src/packs/` — built-in pack registry (`launch-readiness@1`) and YAML/JSON pack loader.
  - `src/runner/` — bounded argv-only subprocess execution (`shell: false`), check executors (`shell`, `ast-grep`, `http-probe`, `mandate-verify`), and `evaluateGates` orchestrator. Never uses `child_process.exec`/`execSync` or `{ shell: true }` (enforced by `rules/no-child-process-exec.yml`).
  - `src/cli/` + `bin/gates.ts` — thin CLI (`eval`, `packs`, `verify-attestation`).
- **Module size**: every source file under `src/` stays <= 300 lines (enforced by `scripts/check-hygiene.ts`).
- **Action bundle**: commit `dist/gates.mjs` whenever `src/` or `bin/gates.ts` changes so `uses: sibylline-labs/gates-action@v2` executes immediately on bare Node >= 20 with zero runtime install.
- **Fail closed & redact secrets**: untrusted YAML/JSON inputs are typed `unknown` and validated with strict bounds; every error code in `src/core/errors.ts` has a matching `### <code>` heading in `docs/ERRORS.md`.
- **Public repository hygiene**: never commit internal org names, issue tracker keys, or private workspace paths. Run `bun run lint:scrub` before pushing.
