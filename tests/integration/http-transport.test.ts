import { expect, test } from "bun:test";
import { createServer } from "node:http";
import { runHttpProbeCheck } from "../../src/runner/http-probe-check";

// admits: integration: pins credential stripping across origins, a stalled body failing the check, and an unread redirect body failing closed; types cannot express any of them
test("http-probe strips credentials cross-origin and fails closed on bodies it cannot read", async () => {
  const server = createServer((req, res) => {
    if (req.url === "/cross") {
      const { port } = server.address() as { port: number };
      res.writeHead(302, { location: `http://localhost:${port}/echo` });
      res.end();
    } else if (req.url === "/stall") {
      res.writeHead(200);
      res.write("partial");
    } else if (req.url === "/bare-redirect") {
      res.writeHead(302);
      res.end("marker");
    } else {
      res.writeHead(200);
      res.end(req.headers.authorization ?? "anonymous");
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as { port: number };
  const probe = (path: string, extra: object) =>
    runHttpProbeCheck({ id: "p", kind: "http-probe", url: `http://127.0.0.1:${port}${path}`, ...extra });
  try {
    const stripped = await probe("/cross", { headers: { authorization: "Bearer x" }, expect_body_contains: ["anonymous"] });
    expect(stripped.verdict).toBe("pass");
    expect((await probe("/stall", { timeout_ms: 100 })).evidence.summary).toBe("HTTP probe failed (TimeoutError)");
    const unread = await probe("/bare-redirect", { expect_status: [302], forbid_body_contains: ["marker"] });
    expect(unread.verdict).toBe("fail");
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
