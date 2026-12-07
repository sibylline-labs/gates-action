import { describe, expect, test } from "bun:test";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { runZeroFlagOnboardingCheck } from "../../src/packs/launch-readiness/onboarding";

function startTestServer() {
  const seenHeaders: Array<Record<string, string | string[] | undefined>> = [];
  const server = createServer((req, res) => {
    seenHeaders.push(req.headers);
    if (req.url === "/ok") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ status: "ready", flags_required: 0 }));
      return;
    }
    if (req.url === "/lockout") {
      res.writeHead(200, { "content-type": "text/html" });
      res.end("<html><body>Feature flag required for your organization</body></html>");
      return;
    }
    if (req.url === "/missing") {
      res.writeHead(404, { "content-type": "text/plain" });
      res.end("Not Found");
      return;
    }
    res.writeHead(200, { "content-type": "text/plain" });
    res.end("ok");
  });
  return new Promise<{ url: string; close: () => Promise<void>; seenHeaders: typeof seenHeaders }>((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address() as AddressInfo;
      resolve({
        url: `http://127.0.0.1:${addr.port}`,
        seenHeaders,
        close: () => new Promise<void>((r) => server.close(() => r())),
      });
    });
  });
}

describe("packs/launch-readiness/zero-flag-onboarding", () => {
  // admits: boundary-io: executes real HTTP probes against an ephemeral loopback server verifying optional skip, required fail-closed, 200 JSON pass, 404 fail, and lockout marker fail.
  test("skips optionally when unset, fails closed when required, passes 200 ready, and fails on 404 or flag lockout", async () => {
    const ctx = {
      cwd: process.cwd(),
      subjectSha: "69af4dddb953a4e8bebcbaead6fa68ef1a8d2363",
      actor: "test",
      changedFiles: [],
      env: {},
    };

    const optionalSkip = await runZeroFlagOnboardingCheck({}, ctx);
    expect(optionalSkip.verdict).toBe("pass");
    expect(optionalSkip.evidence.details?.skipped).toBe(true);

    const requiredMissing = await runZeroFlagOnboardingCheck({ required: true }, ctx);
    expect(requiredMissing.verdict).toBe("fail");
    expect(requiredMissing.evidence.diagnostics?.[0]?.code).toBe("onboarding_url_missing");

    const srv = await startTestServer();
    try {
      const pass = await runZeroFlagOnboardingCheck(
        { url: `${srv.url}/ok`, expect_json_fields: { status: "ready", flags_required: 0 } },
        ctx,
      );
      expect(pass.verdict).toBe("pass");

      const lockout = await runZeroFlagOnboardingCheck({ url: `${srv.url}/lockout` }, ctx);
      expect(lockout.verdict).toBe("fail");

      const notFound = await runZeroFlagOnboardingCheck({ url: `${srv.url}/missing` }, ctx);
      expect(notFound.verdict).toBe("fail");

      // Non-loopback insecure http:// refused fail-closed
      const insecure = await runZeroFlagOnboardingCheck({ url: "http://remote.example.com/onboarding" }, ctx);
      expect(insecure.verdict).toBe("fail");
      expect(insecure.evidence.diagnostics?.[0]?.code).toBe("http_url_invalid");
    } finally {
      await srv.close();
    }
  });
});
