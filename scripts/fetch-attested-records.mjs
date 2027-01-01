#!/usr/bin/env node
// Downloads the latest `attested-ci-records` artifact from the most recent
// successful `push` run on `main` into the destination directory (outside the
// checkout). Fails soft to an empty directory so `gates plan` fails closed.
import { spawnSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ARTIFACT_NAME = "attested-ci-records";
const MAX_ZIP_BYTES = 16 * 1024 * 1024;
const API_ORIGIN = "https://api.github.com";

const destDir = process.argv[2];
const repo = process.env.GITHUB_REPOSITORY ?? "";
const token = process.env.GH_TOKEN ?? "";
const tempDir = process.env.RUNNER_TEMP ?? "";

if (!destDir || !/^[\w.-]+\/[\w.-]+$/.test(repo)) {
  console.error("usage: fetch-attested-records.mjs <dest-dir> (with GITHUB_REPOSITORY set)");
  process.exit(2);
}

rmSync(destDir, { recursive: true, force: true });
mkdirSync(destDir, { recursive: true });

if (!token) {
  console.log("no GH_TOKEN set; leaving attested-in empty");
  process.exit(0);
}

async function apiJson(path) {
  const res = await fetch(`${API_ORIGIN}${path}`, {
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${token}`,
      "x-github-api-version": "2022-11-28",
    },
    redirect: "manual",
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) return { ok: false, status: res.status };
  return { ok: true, data: await res.json() };
}

async function downloadZip(path, zipPath) {
  // Send the token only to api.github.com; follow the signed storage redirect without it.
  const first = await fetch(`${API_ORIGIN}${path}`, {
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${token}`,
      "x-github-api-version": "2022-11-28",
    },
    redirect: "manual",
    signal: AbortSignal.timeout(15_000),
  });
  if (first.status < 300 || first.status >= 400) return false;
  const location = first.headers.get("location");
  if (!location) return false;
  const target = new URL(location);
  if (target.protocol !== "https:") return false;

  const second = await fetch(target.toString(), {
    redirect: "manual",
    signal: AbortSignal.timeout(30_000),
  });
  if (!second.ok) return false;
  const declared = Number(second.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > MAX_ZIP_BYTES) {
    console.log(`artifact ${ARTIFACT_NAME} exceeds ${MAX_ZIP_BYTES} bytes; skipping`);
    return false;
  }
  const reader = second.body?.getReader();
  if (!reader) return false;
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_ZIP_BYTES) {
      await reader.cancel();
      console.log(`artifact ${ARTIFACT_NAME} exceeded ${MAX_ZIP_BYTES} bytes during read; skipping`);
      return false;
    }
    chunks.push(value);
  }
  const buf = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    buf.set(chunk, offset);
    offset += chunk.byteLength;
  }
  writeFileSync(zipPath, buf);
  return true;
}

const runsReply = await apiJson(
  `/repos/${repo}/actions/runs?branch=main&event=push&status=success&per_page=10`,
);
if (!runsReply.ok) {
  console.log(`could not list main push runs (HTTP ${runsReply.status}); leaving attested-in empty`);
  process.exit(0);
}

const runs = Array.isArray(runsReply.data?.workflow_runs) ? runsReply.data.workflow_runs : [];
for (const run of runs) {
  const artReply = await apiJson(`/repos/${repo}/actions/runs/${run.id}/artifacts?per_page=30`);
  if (!artReply.ok) continue;
  const artifacts = Array.isArray(artReply.data?.artifacts) ? artReply.data.artifacts : [];
  const match = artifacts.find((a) => a && a.name === ARTIFACT_NAME && a.expired === false);
  if (!match) continue;

  const zipPath = join(tempDir || destDir, `${ARTIFACT_NAME}.zip`);
  try {
    const ok = await downloadZip(`/repos/${repo}/actions/artifacts/${match.id}/zip`, zipPath);
    if (!ok) continue;
    const unzip = spawnSync("unzip", ["-j", "-q", "-o", zipPath, "attestations.json", "-d", destDir], {
      stdio: "inherit",
    });
    if (unzip.status === 0) {
      console.log(`fetched ${ARTIFACT_NAME} from run ${run.id} (${String(run.head_sha ?? "").slice(0, 12)})`);
      process.exit(0);
    }
  } finally {
    rmSync(zipPath, { force: true });
  }
}

console.log(`no unexpired ${ARTIFACT_NAME} artifact found on main; leaving attested-in empty`);
