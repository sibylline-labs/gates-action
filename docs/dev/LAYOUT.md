# Repository Layout

```text
gates-action/
├── action.yml                          # Backwards-compatible v1 (eris) + zero-SaaS v2 composite Action
├── bin/
│   └── gates.ts                        # CLI executable entrypoint
├── dist/
│   └── gates.mjs                       # Committed zero-install Node >= 20 bundle for GitHub Actions
├── scripts/
│   ├── install-eris.sh                 # v1 eris release installer with SHA256SUMS verification
│   ├── resolve-mode.sh                 # Action mode resolver (auto | v1 | v2)
│   ├── run-v2.sh                       # Action v2 executor invoking dist/gates.mjs
│   ├── check-hygiene.ts                # Structural hygiene gate (LOC cap, plane layout, error docs parity)
│   └── scrub-check.ts                  # Public-repo tree + history leak scanner
├── rules/                              # ast-grep rules (severity: error)
│   ├── core-no-io-imports.yml          # Bans Node built-ins & higher-plane imports in src/core/
│   ├── gates-skip-requires-verified-brand.yml # Only the verifier may make a skip decision
│   ├── no-child-process-exec.yml       # Bans exec/execSync and shell:true in src/
│   ├── no-test-imports.yml             # Bans imports from tests/ in src/ and bin/
│   └── regex-no-lookbehind.yml         # Bans regex lookbehinds in redactor and leak scanner
├── rule-tests/                         # ast-grep rule unit tests
├── src/
│   ├── index.ts                        # Public library root barrel
│   ├── core/                           # Plane 1: pure, runtime-agnostic contracts & crypto
│   │   ├── attestation.ts              # gate-attestation@2 emitter, verifier & gate-receipt@v3 bridge
│   │   ├── attestation-credential.ts   # What shows whose key signed, and key thumbprints
│   │   ├── attestation-inputs.ts       # inputs_sha & env_digest calculators
│   │   ├── attestation-provenance.ts   # Pinned trust & tier derivation
│   │   ├── attestation-sign.ts         # ES256 signers for issuer, OIDC & Mandate keys
│   │   ├── attestation-v3.ts           # gate-attestation@3 emitter, strict parser & signed claims
│   │   ├── attestation-verify.ts       # verifySignedAttestation & attestedSkip, the only sources of a skip
│   │   ├── canonical.ts                # Deterministic canonical JSON & WebCrypto SHA-256
│   │   ├── check-inputs.ts             # `inputs` declaration of a shell check
│   │   ├── check-pack.ts               # check-pack@1 strict YAML/JSON parser & validator
│   │   ├── errors.ts                   # Stable GatesError catalog (1:1 with docs/ERRORS.md)
│   │   ├── glob.ts                     # Deterministic glob matcher with negation
│   │   ├── linear-extension.ts         # linear:extension v1 validator, HTML-comment serializer & riskScore mapper
│   │   ├── mandate-claims.ts           # Closed-key readers for offline Mandate proofs
│   │   ├── mandate-crypto.ts           # Pure WebCrypto P-256 DER/JWS/WebAuthn primitives
│   │   ├── mandate-scope.ts            # Mandate Spec v1 scope parser & narrowing lattice
│   │   ├── mandate-verify.ts           # Tier 1 offline & Tier 2 MandateStamp verifier
│   │   ├── oidc-verify.ts              # RS256 OIDC token verifier
│   │   ├── policy.ts                   # gates-policy@2 parser & deterministic rule evaluator
│   │   ├── policy-monotone.ts          # Tighter/wider comparison of two policy sides
│   │   ├── policy-surfaces.ts          # Optional surfaces map (tag -> class vocabulary)
│   │   ├── vocabulary.ts               # Append-only class vocabulary comparison
│   │   └── redact.ts                   # Linear-time idempotent multi-class secret redactor
│   ├── packs/                          # Plane 2: built-in packs & pack loader
│   │   ├── index.ts                    # Built-in pack registry & YAML/JSON file loader
│   │   ├── dst-coverage/               # dst-coverage@1 obligation-vs-attestation cross-check
│   │   │   ├── coverage.ts             # obligations-covered check
│   │   │   ├── index.ts                # dst-coverage@1 definition & dispatch
│   │   │   └── input.ts                # bounded JSON loaders for obligations & attestation
│   │   ├── security-surface/           # security-surface@1 static CI workflow checks
│   │   │   ├── ci-checks.ts            # ci-unreviewed-tag-deploy & ci-unprotected-secret-workflow
│   │   │   ├── index.ts                # security-surface@1 definition & dispatch
│   │   │   └── workflows.ts            # .github/workflows YAML fact extraction
│   │   └── launch-readiness/           # Flagship launch-readiness@1 pack
│   │       ├── clean-room.ts           # npm pack + stripped-env isolated install & smoke runner
│   │       ├── cli-doc-parser.ts       # Fenced shell CLI invocation parser
│   │       ├── cli-parity.ts           # Docs-vs---help CLI parity verifier
│   │       ├── index.ts                # launch-readiness@1 definition & dispatch
│   │       ├── internal-leak.ts        # Tracked files + commit history leak scanner
│   │       ├── leak-rules.ts           # Default leak vocabularies & linear patterns
│   │       ├── onboarding.ts           # Optional unflagged HTTP onboarding smoke probe
│   │       └── package-discovery.ts    # Publishable package & workspace bin discovery
│   ├── runner/                         # Plane 3: bounded subprocess & check executors
│   │   ├── ast-grep-check.ts           # ast-grep scan --json=stream executor
│   │   ├── attest-check.ts             # Runs an addressed check & signs the result
│   │   ├── check-address.ts            # inputs_sha & env_digest of a check in a checkout
│   │   ├── evaluate.ts                 # Deterministic evaluateGates orchestrator
│   │   ├── exec.ts                     # Bounded argv-only spawnSync, ANSI strip & git context
│   │   ├── github-oidc.ts              # OIDC token request to the GitHub Actions runner
│   │   ├── http-probe-check.ts         # HTTPS-by-default HTTP probe with cross-origin header strip
│   │   ├── mandate-check.ts            # mandate-verify file/env loader & verifier bridge
│   │   ├── monotone-check.ts           # policy/monotone check
│   │   ├── pinned-mandate.ts           # Mandate verifier that requires a pinned key set
│   │   ├── policy-base.ts              # Base-ref policy, pack & signing-key reader
│   │   ├── trust-file.ts               # JWKS reader that prefers the base ref's copy
│   │   ├── sealed-tree.ts              # Proves the checkout equals HEAD
│   │   ├── shell-check.ts              # shell check executor
│   │   ├── waiver-proof.ts             # Mandate waiver scope, delegation & base-ref key rules
│   │   ├── types.ts                    # Shared check execution types
│   │   └── workspace-closure.ts        # Files a JS/TS workspace package depends on
│   └── cli/                            # Plane 4: thin CLI router & formatters
│       ├── args.ts                     # Strict CLI argument parser
│       ├── format.ts                   # Text, JSON, GitHub summary & annotation formatters
│       └── main.ts                     # eval, packs, verify-attestation router
└── tests/                              # Unit, pack, integration, and bare-Node smoke tests
    ├── attested-ci/                    # Signed-skip loop & test-only authorities
    └── fixtures/mandate-vectors/       # Published Mandate vectors
```
