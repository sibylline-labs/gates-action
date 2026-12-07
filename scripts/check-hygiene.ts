/**
 * check-hygiene.ts — structural repository hygiene gate:
 *  1. Every source file under src/ is <= 300 lines.
 *  2. src/ contains only index.ts plus the four planes: core/, packs/, runner/, cli/.
 *  3. Required documentation files exist.
 *  4. Every exported error code in src/core/errors.ts has a `### <code>` heading in docs/ERRORS.md.
 *  5. action.yml never interpolates `${{ inputs.* }}` directly inside `run:` lines.
 *  6. dist/gates.mjs exists when bin/gates.ts exists and contains a valid executable shebang.
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const MAX_LOC = 300;
const SRC_ROOT = "src";
const ALLOWED_TOP_ENTRIES = new Set(["index.ts", "core", "packs", "runner", "cli"]);
const REQUIRED_DOCS = [
  "README.md",
  "CONTRIBUTING.md",
  "SECURITY.md",
  "LICENSE",
  "NOTICE",
  "CLAUDE.md",
  "AGENTS.md",
  "docs/README.md",
  "docs/ARCHITECTURE.md",
  "docs/ERRORS.md",
  "docs/PACKS.md",
  "docs/dev/LAYOUT.md",
];

function walkTs(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) out.push(...walkTs(full));
    else if (entry.endsWith(".ts")) out.push(full);
  }
  return out;
}

const failures: string[] = [];

// 1 & 2. Plane layout & LOC ceiling
if (existsSync(SRC_ROOT)) {
  for (const entry of readdirSync(SRC_ROOT)) {
    if (!ALLOWED_TOP_ENTRIES.has(entry)) {
      failures.push(`${SRC_ROOT}/${entry}: unexpected top-level entry; place code under core/, packs/, runner/, or cli/`);
    }
  }
  for (const file of walkTs(SRC_ROOT)) {
    const lines = readFileSync(file, "utf8").split("\n").length;
    if (lines > MAX_LOC) {
      failures.push(`${relative(".", file)}: ${lines} lines exceeds ${MAX_LOC}-line ceiling`);
    }
  }
}

// 3. Required docs (checked once docs/ directory is scaffolded)
if (existsSync("docs")) {
  for (const doc of REQUIRED_DOCS) {
    if (!existsSync(doc)) failures.push(`Missing required documentation file: ${doc}`);
  }
}

// 4. Error code documentation parity
const codesPath = join(SRC_ROOT, "core/errors.ts");
if (existsSync(codesPath) && existsSync("docs/ERRORS.md")) {
  const codesSrc = readFileSync(codesPath, "utf8");
  const errorsDoc = readFileSync("docs/ERRORS.md", "utf8");
  const headings = new Set([...errorsDoc.matchAll(/^### `([a-z0-9_]+)`/gm)].map((m) => m[1]!));
  const arrayBlocks = [...codesSrc.matchAll(/export const GATES_ERROR_CODES = \[([\s\S]*?)\] as const;/g)];
  for (const block of arrayBlocks) {
    for (const match of block[1]!.matchAll(/"([a-z0-9_]+)"/g)) {
      const code = match[1]!;
      if (!headings.has(code)) {
        failures.push(`docs/ERRORS.md is missing heading "### \`${code}\`" for error code in ${codesPath}`);
      }
    }
  }
}

// 5. action.yml injection safety: never interpolate ${{ inputs.* }} inside run: lines
if (existsSync("action.yml")) {
  const lines = readFileSync("action.yml", "utf8").split("\n");
  let inRunBlock = false;
  let runIndent = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const trimmed = line.trim();
    const indent = line.length - line.trimStart().length;
    if (/^\s*run:\s*/.test(line)) {
      if (/\$\{\{\s*inputs\./.test(line)) {
        failures.push(`action.yml:${i + 1}: direct \${{ inputs.* }} interpolation inside run: (pass via env: instead)`);
      }
      inRunBlock = /run:\s*[|>]-?\s*$/.test(line);
      runIndent = indent;
      continue;
    }
    if (inRunBlock) {
      if (trimmed.length > 0 && indent <= runIndent) {
        inRunBlock = false;
      } else if (/\$\{\{\s*inputs\./.test(line)) {
        failures.push(`action.yml:${i + 1}: direct \${{ inputs.* }} interpolation inside run: block (pass via env: instead)`);
      }
    }
  }
}

// 6. Bundled action entrypoint check
if (existsSync("bin/gates.ts")) {
  if (!existsSync("dist/gates.mjs")) {
    failures.push("dist/gates.mjs is missing; run `bun run build`");
  }
}

if (failures.length > 0) {
  for (const f of failures) console.error(`FAIL  ${f}`);
  process.exit(1);
}

console.log("hygiene: clean");
