/** The entries of a `gates-policy@2` rule's `require` list. */

import { CHECK_ID_RE, PACK_REF_RE } from "./check-pack";
import { GatesError } from "./errors";
import { parseAcceptAttestation, type AcceptAttestation } from "./policy-attestation";
import { GATE_NAME_RE, validateReceiptOptions, type ReceiptSharedOptions } from "./receipt-config";

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export interface PolicyMandateRequirement {
  readonly kind: "mandate";
  readonly scope: string;
  readonly proof_path?: string;
  readonly proof_env?: string;
  readonly jwks_path?: string;
  readonly expected_rp_id?: string;
  readonly expected_origin?: string;
  readonly expected_org_id?: string;
  readonly expected_issuer?: string;
}

export interface PolicyReceiptRequirement extends ReceiptSharedOptions {
  readonly kind: "receipt";
  readonly gate: string;
}

export type PolicyRequirement =
  | { readonly kind: "pack"; readonly pack: string; readonly accept_attestation?: AcceptAttestation }
  | { readonly kind: "check"; readonly check: string; readonly accept_attestation?: AcceptAttestation }
  | PolicyMandateRequirement
  | PolicyReceiptRequirement;

export function parseRequirement(raw: unknown, ctx: string): PolicyRequirement {
  if (typeof raw === "string") {
    if (raw.startsWith("mandate:")) return { kind: "mandate", scope: raw };
    if (raw.startsWith("receipt:")) {
      const gate = raw.slice("receipt:".length);
      if (!GATE_NAME_RE.test(gate)) throw new GatesError("policy_invalid", `${ctx} receipt gate must be a kebab-case slug`);
      return { kind: "receipt", gate };
    }
    if (PACK_REF_RE.test(raw)) return { kind: "pack", pack: raw };
    if (CHECK_ID_RE.test(raw)) return { kind: "check", check: raw };
    throw new GatesError("policy_invalid", `${ctx} must be a pack@major, pack/check, mandate:<scope>, or receipt:<gate>`);
  }
  if (!isRecord(raw)) {
    throw new GatesError("policy_invalid", `${ctx} must be a string or requirement object`);
  }
  const accept = raw.accept_attestation === undefined ? {} : { accept_attestation: parseAcceptAttestation(raw.accept_attestation, ctx) };
  if (typeof raw.check === "string" && CHECK_ID_RE.test(raw.check)) {
    return { kind: "check", check: raw.check, ...accept };
  }
  if (typeof raw.pack === "string" && PACK_REF_RE.test(raw.pack)) {
    return { kind: "pack", pack: raw.pack, ...accept };
  }
  if (raw.accept_attestation !== undefined) {
    throw new GatesError("policy_invalid", `${ctx}.accept_attestation is only allowed on a pack or check requirement`);
  }
  if (typeof raw.receipt === "string") {
    if (!GATE_NAME_RE.test(raw.receipt)) throw new GatesError("policy_invalid", `${ctx}.receipt must be a kebab-case gate slug`);
    const opts = validateReceiptOptions(raw, ctx, "policy_invalid", ["receipt"]);
    return { kind: "receipt", gate: raw.receipt, ...opts };
  }
  if (typeof raw.mandate === "string" && raw.mandate.startsWith("mandate:")) {
    return {
      kind: "mandate",
      scope: raw.mandate,
      ...(typeof raw.proof_path === "string" ? { proof_path: raw.proof_path } : {}),
      ...(typeof raw.proof_env === "string" ? { proof_env: raw.proof_env } : {}),
      ...(typeof raw.jwks_path === "string" ? { jwks_path: raw.jwks_path } : {}),
      ...(typeof raw.expected_rp_id === "string" ? { expected_rp_id: raw.expected_rp_id } : {}),
      ...(typeof raw.expected_origin === "string" ? { expected_origin: raw.expected_origin } : {}),
      ...(typeof raw.expected_org_id === "string" ? { expected_org_id: raw.expected_org_id } : {}),
      ...(typeof raw.expected_issuer === "string" ? { expected_issuer: raw.expected_issuer } : {}),
    };
  }
  throw new GatesError("policy_invalid", `${ctx} requirement object must specify pack, check, mandate, or receipt`);
}
