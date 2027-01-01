/**
 * Default vocabularies and linear regex patterns for `launch-readiness/zero-internal-leak`.
 * Zero lookbehinds (enforced by rules/regex-no-lookbehind.yml).
 */

export const STANDARD_PREFIXES: ReadonlySet<string> = new Set([
  "ABC", "AES", "ANSI", "API", "APR", "ASCII", "AUG", "CD", "CI", "CLI", "CRLF", "CVE", "CWE",
  "DB", "DEC", "DER", "DNS", "ECDSA", "EIP", "EOF", "ERC", "ES", "EXAMPLE", "FEB", "FS",
  "HTML", "HTTP", "ID", "IO", "IP", "IPC", "ISO", "JAN", "JSON", "JUL", "JUN", "JWK", "JWS", "JWT",
  "MAR", "MAY", "MIT", "NFR", "NOV", "NPM", "OCT", "OIDC", "OK", "OS", "OSS", "POSIX", "PR", "RFC", "RPC", "RSA",
  "SDK", "SEP", "SHA", "SQL", "SSL", "TCP", "TLS", "TTY", "UDP", "UI", "ULID", "URI",
  "URL", "UTF", "UUID", "UX", "VM", "YAML",
]);

export const DEVICE_USER_CODE_RE = /(?:user_code["']?\s*[:=]\s*["']|[?&]code=)([A-Z]{2,6}-\d+)\b/g;

export const DEFAULT_SKIP_PATHS: ReadonlySet<string> = new Set([
  "bun.lock",
  "package-lock.json",
  "pnpm-lock.yaml",
  "yarn.lock",
  "dist/gates.mjs",
  "dist/gates-lib.mjs",
  "dist/gates-core.mjs",
  "scripts/scrub-check.ts",
  "src/packs/launch-readiness/internal-leak.ts",
  "src/packs/launch-readiness/leak-rules.ts",
  "src/core/redact.ts",
]);

export const DEFAULT_FORBIDDEN_DOMAINS: ReadonlyArray<string> = [
  ".svc.cluster.local",
  ".workers.dev",
  ".run.app",
  ".cloudfunctions.net",
  ".appspot.com",
  "linear.app/",
];

export const DEFAULT_FORBIDDEN_PATHS: ReadonlyArray<string> = [
  "thoughts/",
  ".claude/worktrees/",
  "secretmanager.googleapis",
  "keyRings/",
  "cryptoKeys/",
  "vault://",
  "gs://",
  "s3://",
];

export const TRACKER_KEY_RE = /\b([A-Z]{2,6})-(\d+)\b/g;

export const SECRET_LITERAL_RE = new RegExp(
  [
    String.raw`\bgh[pousr]_[A-Za-z0-9]{36,}`,
    String.raw`\bgithub_pat_[A-Za-z0-9_]{22,}`,
    String.raw`\b(?:AKIA|ASIA)[0-9A-Z]{16}\b`,
    String.raw`\bxox[baprs]-[0-9A-Za-z-]{10,}`,
    String.raw`\bsk-(?:ant-|proj-|live-|test-)?[A-Za-z0-9_-]{20,}`,
    String.raw`\bAIza[0-9A-Za-z_-]{35}`,
  ].join("|"),
  "g",
);

/** What may stand between a PEM header and its key: line breaks (or `\n` escapes), quotes, `+`, comment marks, PEM headers. */
const PEM_GAP = String.raw`(?:[\s"'\x60,#*>|-]|\\+[nrt]|\+(?=[\s"'\x60])|\/\/(?=\s)|[A-Za-z]+-[A-Za-z]+: [^\n\\]{1,80}(?=[\n\\])){0,400}`;

/** A private key block over the whole text: header, at least 40 base64 characters (`/` may be escaped), and an END marker. */
export const PEM_PRIVATE_KEY_RE = new RegExp(
  String.raw`-----BEGIN [A-Z0-9 ]{0,40}PRIVATE KEY-----${PEM_GAP}(?:[A-Za-z0-9+/=]|\\\/){40}[\s\S]{0,16384}?-----END [A-Z0-9 ]{0,40}PRIVATE KEY-----`,
  "g",
);
