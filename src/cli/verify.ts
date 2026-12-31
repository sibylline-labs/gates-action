/** `gates verify-attestation`: digest checks on attestation files. It does not verify signers. */

import { existsSync, readFileSync } from "node:fs";
import {
  buildAttestationBundle,
  GATE_ATTESTATION_BUNDLE_SCHEMA,
  verifyAttestationIntegrity,
  type GateAttestationBundle,
} from "../core/attestation";
import {
  buildAttestationBundleV3,
  GATE_ATTESTATION_BUNDLE_V3_SCHEMA,
  parseAttestationV3,
  type GateAttestationBundleV3,
} from "../core/attestation-v3";

export interface VerifyResult {
  readonly ok: boolean;
  readonly count: number;
  readonly detail: string;
}

async function verifySignedBundle(bundle: GateAttestationBundleV3): Promise<VerifyResult> {
  if (!Array.isArray(bundle.attestations)) return { ok: false, count: 0, detail: "Bundle attestations must be an array" };
  const count = bundle.attestations.length;
  for (const record of bundle.attestations) {
    const parsed = await parseAttestationV3(record);
    if (!parsed.ok) return { ok: false, count, detail: parsed.detail };
  }
  if ((await buildAttestationBundleV3(bundle.attestations)).bundle_sha !== bundle.bundle_sha) {
    return { ok: false, count, detail: "bundle_sha does not match canonical bundle digest" };
  }
  return { ok: true, count, detail: `Verified bundle digests, not signers (${count} signed attestation(s), sha=${bundle.bundle_sha.slice(0, 12)})` };
}

export async function verifyAttestationFile(filePath: string): Promise<VerifyResult> {
  if (!existsSync(filePath)) {
    return { ok: false, count: 0, detail: `File not found: ${filePath}` };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(filePath, "utf8")) as unknown;
  } catch {
    return { ok: false, count: 0, detail: "Invalid JSON document" };
  }
  const schema = typeof raw === "object" && raw !== null && !Array.isArray(raw) ? (raw as Record<string, unknown>).schema : undefined;
  if (schema === GATE_ATTESTATION_BUNDLE_V3_SCHEMA) return verifySignedBundle(raw as GateAttestationBundleV3);
  if (schema === GATE_ATTESTATION_BUNDLE_SCHEMA) {
    const bundle = raw as GateAttestationBundle;
    if (!Array.isArray(bundle.attestations)) return { ok: false, count: 0, detail: "Bundle attestations must be an array" };
    for (const att of bundle.attestations) {
      const check = await verifyAttestationIntegrity(att);
      if (!check.ok) return { ok: false, count: bundle.attestations.length, detail: `${att.check_id ?? "unknown"}: ${check.detail}` };
    }
    const recomputed = await buildAttestationBundle({
      subject_sha: bundle.subject_sha,
      ...(bundle.policy_sha !== undefined ? { policy_sha: bundle.policy_sha } : {}),
      attestations: bundle.attestations,
    });
    if (recomputed.bundle_sha !== bundle.bundle_sha) {
      return { ok: false, count: bundle.attestations.length, detail: "bundle_sha does not match canonical bundle digest" };
    }
    return { ok: true, count: bundle.attestations.length, detail: `Verified bundle (${bundle.attestations.length} attestation(s), sha=${bundle.bundle_sha.slice(0, 12)})` };
  }

  const single = await verifyAttestationIntegrity(raw);
  if (!single.ok) return { ok: false, count: 1, detail: single.detail };
  return { ok: true, count: 1, detail: `Verified gate-attestation@2 (sha=${single.attestation_sha.slice(0, 12)})` };
}
