/**
 * Pure, linear-time, idempotent multi-class secret redactor for gate-attestation@2
 * evidence and CLI diagnostics.
 *
 * Invariants:
 *  - Zero lookbehinds (enforced by rules/regex-no-lookbehind.yml).
 *  - All character-class quantifiers are bounded to prevent catastrophic backtracking.
 *  - Strictly idempotent: redact(redact(s).text).total === 0.
 *  - Preserves 40-char and 64-char hex digests (subject_sha, evidence_sha, attestation_sha)
 *    and ordinary mid-word prose (e.g. `risk-assessment-...`).
 */

export const REDACTION_CLASSES = [
  "gcp-private-key",
  "pem",
  "jwt",
  "sib-token",
  "sibdc-code",
  "mandate-token",
  "aws-key",
  "github-token",
  "slack-token",
  "google-api-key",
  "sk-key",
  "auth-header",
  "conn-string",
  "url-secret",
  "assignment",
] as const;

export type RedactionClass = (typeof REDACTION_CLASSES)[number];

export interface RedactionResult {
  readonly text: string;
  readonly counts: Readonly<Record<RedactionClass, number>>;
  readonly total: number;
}

export interface DeepRedactionResult<T> {
  readonly value: T;
  readonly counts: Readonly<Record<RedactionClass, number>>;
  readonly total: number;
}

const MARKER = "«redacted:[a-z-]{1,40}»";
const EXACT_MARKER_RE = new RegExp(`^${MARKER}$`);

function emptyCounts(): Record<RedactionClass, number> {
  const counts = {} as Record<RedactionClass, number>;
  for (const c of REDACTION_CLASSES) counts[c] = 0;
  return counts;
}

function marker(cls: RedactionClass): string {
  return `«redacted:${cls}»`;
}

// 1. JSON-embedded GCP private key before generic PEM
const GCP_PRIVATE_KEY_RE = new RegExp(
  `("private_key"\\s*:\\s*")(?!${MARKER}")((?:[^"\\\\]|\\\\.){1,16384})(")`,
  "g",
);

// 2. PEM blocks (PKCS8, RSA, EC, OPENSSH, CRLF or LF)
const PEM_RE =
  /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]{1,16384}?-----END [A-Z0-9 ]*PRIVATE KEY-----/g;

// 3. Compact JWTs
const JWT_RE = /eyJ[A-Za-z0-9_-]{10,500}\.[A-Za-z0-9_-]{10,500}\.[A-Za-z0-9_-]{10,500}/g;

// 4. Platform bearer / device / mandate handles
const SIB_TOKEN_RE = /sib_[0-9A-Za-z]{26}_[A-Za-z0-9_-]{43}/g;
const SIBDC_CODE_RE = /sibdc_[A-Za-z]{8}_[A-Za-z0-9_-]{43}/g;
const MANDATE_TOKEN_RE = /\b(?:mnd|mct)_[0-9A-Za-z]{16,40}_[A-Za-z0-9_-]{20,128}/g;

// 5. Cloud & provider keys
const AWS_KEY_ID_RE = /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g;
const AWS_SECRET_RE = /aws_secret_access_key\s*[:=]\s*['"]?[A-Za-z0-9/+=]{20,80}['"]?/gi;
const GITHUB_TOKEN_RE = /\b(?:gh[pousr]_[A-Za-z0-9]{36,255}|github_pat_[A-Za-z0-9_]{22,255})\b/g;
const SLACK_TOKEN_RE = /\bxox[baprs]-[A-Za-z0-9-]{10,128}\b/g;
const GOOGLE_API_KEY_RE = /\bAIza[0-9A-Za-z_-]{35}\b/g;
const SK_KEY_RE = /\bsk-(?:ant-|proj-|live-|test-)?[A-Za-z0-9_-]{20,120}\b/g;

// 6. Authorization headers (preserves surrounding quotes when inside `-H "Authorization: ..."`)
const AUTH_SCHEME = "[A-Za-z][A-Za-z0-9._-]{0,40}";
const AUTH_DECLINED = `(?:Bearer|Basic|Token|Digest|Negotiate|NTLM|OAuth|DPoP)\\s+${MARKER}(?=[\\s"']|$)`;
const AUTH_HEADER_RE = new RegExp(
  `Authorization:\\s*(?!${AUTH_DECLINED})(${AUTH_SCHEME})\\s+([^\\s\\r\\n"']{1,2048})`,
  "gi",
);

// 7. Connection strings with inline user:password@host
const CONN_STRING_RE =
  /[a-zA-Z][a-zA-Z0-9+.-]{0,30}:\/\/[^\s:@/"']{1,255}:[^\s@/"']{1,255}@[^\s/"']{1,255}/g;

// 8. URL query-string secret parameters (?token=..., &access_token=..., &api_key=..., &sig=..., &X-Amz-Signature=...)
const URL_SECRET_PARAM =
  "(?:access_token|refresh_token|id_token|token|api_key|apikey|secret|client_secret|sig|signature|x-amz-signature|x-amz-security-token|x-goog-signature|auth|key)";
const URL_SECRET_RE = new RegExp(
  `([?&])(${URL_SECRET_PARAM})=(?!${MARKER}(?:[&#\\s"']|$))([^&#\\s"']{4,2048})`,
  "gi",
);

// 9. Governed key-name assignments (NAME=value / NAME: value)
const GOVERNED_NAME =
  "[A-Za-z0-9_-]{0,60}(?:SECRET|TOKEN|PASSWORD|PASSWD|PRIVATE[_-]KEY|API[_-]KEY|CREDENTIAL|ACCESS[_-]KEY|CLIENT[_-]SECRET|MNEMONIC|SEED|SESSION|COOKIE|AUTH)[A-Za-z0-9_-]{0,60}";
const QUOTED_VAL = `"(?:[^"\\\\\\r\\n]|\\\\.){0,20000}"|'(?:[^'\\\\\\r\\n]|\\\\.){0,20000}'`;
const EXACT_MARKER_GUARD = `(?!(?:${MARKER}|"${MARKER}"|'${MARKER}')(?![^\\s,}\\]&#]))`;
const ASSIGNMENT_RE = new RegExp(
  `(?:(?<q>["'])(?<qname>${GOVERNED_NAME})\\k<q>|\\b(?<uname>${GOVERNED_NAME})\\b)` +
    `(?<sep>\\s*[:=]\\s*)${EXACT_MARKER_GUARD}` +
    `(?<value>${QUOTED_VAL}|[^\\s,}\\]]{4,20000})`,
  "gi",
);

const AUTH_DECLINED_RE = new RegExp(`^authorization:\\s*${AUTH_DECLINED}`, "i");
const CREDENTIAL_NAME_RE =
  /SECRET|TOKEN|PASSWORD|PASSWD|PRIVATE[_-]KEY|API[_-]KEY|CREDENTIAL|ACCESS[_-]KEY|MNEMONIC/i;
const SENSITIVE_OBJECT_KEY_RE =
  /^(?:[A-Za-z0-9_-]*?(?:secret|token|password|passwd|private[_-]?key|api[_-]?key|credential|access[_-]?key|client[_-]?secret|authorization|cookie|set-cookie|x-api-key|x-auth-token))$/i;
const WORD_NAME_RE = /^[A-Za-z]*[a-z][A-Za-z]*$/;
const MARKER_GLOBAL_RE = new RegExp(MARKER, "g");
const MARKER_TAIL_RE = new RegExp(`${MARKER}[^\\s,}\\]]`);

function isSecretShaped(value: string): boolean {
  const residue = value.replace(MARKER_GLOBAL_RE, "");
  return residue.length >= 16 || (residue.length >= 8 && /[0-9]/.test(residue));
}

function runWholePass(
  text: string,
  cls: RedactionClass,
  re: RegExp,
  counts: Record<RedactionClass, number>,
): string {
  re.lastIndex = 0;
  return text.replace(re, () => {
    counts[cls]++;
    return marker(cls);
  });
}

function runAssignmentPass(text: string, counts: Record<RedactionClass, number>): string {
  ASSIGNMENT_RE.lastIndex = 0;
  return text.replace(ASSIGNMENT_RE, (full, ...rest) => {
    const offset = rest[rest.length - 3] as number;
    const groups = rest[rest.length - 1] as {
      q?: string;
      qname?: string;
      uname?: string;
      sep: string;
      value: string;
    };
    const name = groups.uname ?? groups.qname ?? "";
    if (groups.uname !== undefined && name.toLowerCase().endsWith("authorization")) {
      const slice = text.slice(offset + name.length - "authorization".length);
      if (AUTH_DECLINED_RE.test(slice)) return full;
    }
    const isQuoted = groups.value.startsWith('"') || groups.value.startsWith("'");
    const hasMarkerTail = MARKER_TAIL_RE.test(groups.value);
    if (
      !isQuoted &&
      !hasMarkerTail &&
      WORD_NAME_RE.test(name) &&
      !CREDENTIAL_NAME_RE.test(name) &&
      !isSecretShaped(groups.value)
    ) {
      return full;
    }
    counts.assignment++;
    const keyOut = groups.q !== undefined ? `${groups.q}${name}${groups.q}` : name;
    return `${keyOut}${groups.sep}${marker("assignment")}`;
  });
}

export function redact(input: string): RedactionResult {
  const counts = emptyCounts();
  let text = input;

  GCP_PRIVATE_KEY_RE.lastIndex = 0;
  text = text.replace(GCP_PRIVATE_KEY_RE, (_m, prefix: string, _val: string, suffix: string) => {
    counts["gcp-private-key"]++;
    return `${prefix}${marker("gcp-private-key")}${suffix}`;
  });

  text = runWholePass(text, "pem", PEM_RE, counts);
  text = runWholePass(text, "jwt", JWT_RE, counts);
  text = runWholePass(text, "sib-token", SIB_TOKEN_RE, counts);
  text = runWholePass(text, "sibdc-code", SIBDC_CODE_RE, counts);
  text = runWholePass(text, "mandate-token", MANDATE_TOKEN_RE, counts);
  text = runWholePass(text, "aws-key", AWS_KEY_ID_RE, counts);
  text = runWholePass(text, "aws-key", AWS_SECRET_RE, counts);
  text = runWholePass(text, "github-token", GITHUB_TOKEN_RE, counts);
  text = runWholePass(text, "slack-token", SLACK_TOKEN_RE, counts);
  text = runWholePass(text, "google-api-key", GOOGLE_API_KEY_RE, counts);
  text = runWholePass(text, "sk-key", SK_KEY_RE, counts);

  AUTH_HEADER_RE.lastIndex = 0;
  text = text.replace(AUTH_HEADER_RE, (_m, scheme: string) => {
    counts["auth-header"]++;
    return `Authorization: ${scheme} ${marker("auth-header")}`;
  });

  text = runWholePass(text, "conn-string", CONN_STRING_RE, counts);

  URL_SECRET_RE.lastIndex = 0;
  text = text.replace(URL_SECRET_RE, (_m, sep: string, param: string) => {
    counts["url-secret"]++;
    return `${sep}${param}=${marker("url-secret")}`;
  });

  text = runWholePass(text, "aws-key", AWS_KEY_ID_RE, counts);
  text = runAssignmentPass(text, counts);

  const total = REDACTION_CLASSES.reduce((sum, cls) => sum + counts[cls], 0);
  return { text, counts, total };
}

/**
 * Redact every string leaf across an arbitrary JSON-compatible value tree,
 * plus any string value sitting directly under a sensitive object key name
 * (e.g. `headers.authorization`, `headers["x-api-key"]`, `password`, `token`).
 */
export function redactDeep<T>(value: T): DeepRedactionResult<T> {
  const counts = emptyCounts();

  function walk(node: unknown, parentKey?: string): unknown {
    if (typeof node === "string") {
      if (parentKey !== undefined && SENSITIVE_OBJECT_KEY_RE.test(parentKey) && node.length > 0) {
        if (EXACT_MARKER_RE.test(node)) return node;
        const inner = redact(node);
        if (inner.total > 0 && EXACT_MARKER_RE.test(inner.text)) {
          for (const c of REDACTION_CLASSES) counts[c] += inner.counts[c];
          return inner.text;
        }
        counts.assignment++;
        return marker("assignment");
      }
      const r = redact(node);
      for (const c of REDACTION_CLASSES) counts[c] += r.counts[c];
      return r.text;
    }
    if (Array.isArray(node)) {
      return node.map((item) => walk(item));
    }
    if (node !== null && typeof node === "object") {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
        out[k] = walk(v, k);
      }
      return out;
    }
    return node;
  }

  const redacted = walk(value) as T;
  const total = REDACTION_CLASSES.reduce((sum, cls) => sum + counts[cls], 0);
  return { value: redacted, counts, total };
}
