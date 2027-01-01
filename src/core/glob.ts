/**
 * Pure deterministic glob matcher for gates-policy@2 `when.paths` and `when.branches`.
 *
 * Supports:
 *  - `**` (zero or more path segments; a name may hold a newline)
 *  - `*` (any characters except `/`)
 *  - `?` (single non-`/` character)
 *  - `{a,b,c}` simple brace alternation
 *  - `!pattern` negation when evaluated via `matchesAnyGlob`
 */

const REGEX_SPECIAL = /[.+^$()|[\]\\]/g;

function normalizePath(input: string): string {
  return input.replaceAll("\\", "/").replace(/^\.\//, "");
}

function expandBraces(pattern: string): ReadonlyArray<string> {
  const start = pattern.indexOf("{");
  if (start === -1) return [pattern];
  const end = pattern.indexOf("}", start + 1);
  if (end === -1) return [pattern];
  const prefix = pattern.slice(0, start);
  const suffix = pattern.slice(end + 1);
  const options = pattern.slice(start + 1, end).split(",");
  const expanded: Array<string> = [];
  for (const opt of options) {
    for (const tail of expandBraces(suffix)) {
      expanded.push(`${prefix}${opt}${tail}`);
    }
  }
  return expanded;
}

function globToRegExp(rawPattern: string): RegExp {
  const pattern = normalizePath(rawPattern);
  let re = "^";
  let i = 0;
  while (i < pattern.length) {
    const ch = pattern[i]!;
    if (ch === "*") {
      if (pattern[i + 1] === "*") {
        if (pattern[i + 2] === "/") {
          re += "(?:[\\s\\S]*/)?";
          i += 3;
        } else {
          re += "[\\s\\S]*";
          i += 2;
        }
      } else {
        re += "[^/]*";
        i += 1;
      }
    } else if (ch === "?") {
      re += "[^/]";
      i += 1;
    } else {
      re += ch.replace(REGEX_SPECIAL, "\\$&");
      i += 1;
    }
  }
  re += "$";
  return new RegExp(re);
}

/** Return `true` when `candidate` matches a single positive glob `pattern`. */
export function matchGlob(pattern: string, candidate: string): boolean {
  const normCandidate = normalizePath(candidate);
  const variants = expandBraces(normalizePath(pattern));
  return variants.some((v) => globToRegExp(v).test(normCandidate));
}

/**
 * Evaluate a list of glob patterns (supporting `!negation`) against `candidate`.
 * Positive patterns match by OR; a later `!negation` excludes a previously matched path.
 */
export function matchesGlobList(patterns: ReadonlyArray<string>, candidate: string): boolean {
  if (patterns.length === 0) return false;
  let matched = false;
  for (const raw of patterns) {
    if (raw.startsWith("!")) {
      const inner = raw.slice(1);
      if (matched && inner.length > 0 && matchGlob(inner, candidate)) {
        matched = false;
      }
    } else if (!matched && matchGlob(raw, candidate)) {
      matched = true;
    }
  }
  return matched;
}
