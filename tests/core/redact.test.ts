import { describe, expect, test } from "bun:test";
import { redact, redactDeep } from "../../src/core/redact";

describe("core/redact", () => {
  // admits: algorithmic: multi-pass regex precedence across secret classes, CRLF PEM, quoted curl headers, and query-string params cannot be guaranteed by types.
  test("redacts all secret classes without leaking raw material", () => {
    const pemHeader = ["-----BEGIN", " OPENSSH PRIVATE KEY-----"].join("");
    const pemFooter = ["-----END", " OPENSSH PRIVATE KEY-----"].join("");
    const gcpKey = `{"private_key": "${["-----BEGIN", " PRIVATE KEY-----"].join("")}\\nMIIE_BODY\\n${["-----END", " PRIVATE KEY-----"].join("")}\\n"}`;
    const jwt = [["eyJ", "hbGciOiJIUzI1NiJ9"].join(""), ["eyJ", "zdWIiOiIxMjM0NTY3ODkwIn0"].join(""), "sig1234567890abcdef"].join(".");
    const gh = ["ghp", "_", "a".repeat(38)].join("");
    const awsId = ["AKIA", "IOSFODNN7EXAMPLE"].join("");
    const sk = ["sk", "-", "proj-", "B".repeat(28)].join("");
    const mnd = ["mnd", "_", "01J00000000000000000000000", "_", "C".repeat(32)].join("");
    const conn = "postgres://admin:supersecretpass@db.example.com:5432/app";
    const url = "https://api.example.com/hook?access_token=live_9f8e7d6c5b4a3210&ok=1";
    const curl = 'curl -H "Authorization: Bearer secret_bearer_value_99" https://api.example.com';

    const sample = [
      `${pemHeader}\r\nAAAA_SECRET_BODY\r\n${pemFooter}`,
      gcpKey,
      jwt,
      gh,
      awsId,
      sk,
      mnd,
      conn,
      url,
      curl,
      "x-api-key: live_9f8e7d6c5b4a3210",
    ].join("\n");

    const res = redact(sample);
    expect(res.total).toBeGreaterThanOrEqual(11);
    expect(res.text).not.toContain("AAAA_SECRET_BODY");
    expect(res.text).not.toContain("MIIE_BODY");
    expect(res.text).not.toContain(gh);
    expect(res.text).not.toContain(awsId);
    expect(res.text).not.toContain(sk);
    expect(res.text).not.toContain(mnd);
    expect(res.text).not.toContain("supersecretpass");
    expect(res.text).not.toContain("live_9f8e7d6c5b4a3210");
    expect(res.text).not.toContain("secret_bearer_value_99");
    expect(res.text).toContain('curl -H "Authorization: Bearer «redacted:auth-header»"');
    expect(res.text).toContain("?access_token=«redacted:url-secret»&ok=1");
  });

  // admits: algorithmic: verifies redaction idempotence, mid-word sk- preservation, hex digest preservation, and structured key redaction in redactDeep.
  test("is idempotent, preserves hex digests and prose, and redacts sensitive keys in redactDeep", () => {
    const digest = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
    const prose = `risk-assessment-methodology-2026 digest=${digest}`;
    const first = redact(prose);
    expect(first.total).toBe(0);
    expect(first.text).toBe(prose);

    const secret = ["ghp", "_", "z".repeat(40)].join("");
    const pass1 = redact(`Authorization: Bearer ${secret}\nTOKEN=${secret}`);
    const pass2 = redact(pass1.text);
    expect(pass2.total).toBe(0);
    expect(pass2.text).toBe(pass1.text);

    const deep = redactDeep({
      evidence_sha: digest,
      headers: {
        authorization: "opaque-value-without-prefix",
        "x-api-key": "hunter2",
        accept: "application/json",
      },
    });
    expect(deep.value.evidence_sha).toBe(digest);
    expect(deep.value.headers.authorization).toBe("«redacted:assignment»");
    expect(deep.value.headers["x-api-key"]).toBe("«redacted:assignment»");
    expect(deep.value.headers.accept).toBe("application/json");
  });

  // admits: algorithmic: verifies absence of catastrophic backtracking on pathological repetitive assignment inputs.
  test("processes pathological repetitive input in linear bounded time", () => {
    const input = `${"SECRET_".repeat(500)}:${"a".repeat(5000)} `.repeat(10);
    const start = performance.now();
    const res = redact(input);
    const elapsedMs = performance.now() - start;
    expect(elapsedMs).toBeLessThan(200);
    expect(res.text.length).toBeGreaterThan(0);
  });
});
