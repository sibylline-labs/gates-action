/** How `eris` runs this repo. `eris` reads it as text, so every value is a literal. Architecture is in `pragma.ts`. */
export default {
  kind: "root",
  service: "gates-action",
  repo: { github: "gates-action" },
  discover: { language: "typescript", paths: ["src", "bin"] },
  ci: {
    local: {
      command: "bun run ci",
      gates: {
        typecheck: "bun run typecheck",
        "ast-grep": "bun run lint:ast-grep",
        shell: "bun run lint:shell",
        hygiene: "bun run lint:hygiene",
        scrub: "bun run lint:scrub",
        "pragma-lint": "bun run lint:pragma",
        test: "bun run test",
      },
    },
  },
};
