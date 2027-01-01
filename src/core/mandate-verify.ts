/**
 * Pure WebCrypto Mandate Spec v1 verifier supporting:
 *  - Tier 1 offline `mandate-proof@1` bundles (WebAuthn root + ES256 JWS chain + monotonic narrowing)
 *  - Tier 2 online `MandateStamp` ES256 JWS verification against JWKS
 */

import { canonicalJson, sha256Base64Url } from "./canonical";
import {
  importP256VerifyKey,
  normalizeP256PublicJwk,
  type P256PublicJwk,
  parseCompactJws,
  verifyCompactEs256Jws,
  verifyWebAuthnAssertion,
} from "./mandate-crypto";
import {
  DIRECT_ROOT_ONLY_VERBS,
  findCoveringMandateScope,
  mandateScopeCovers,
  parseMandateScope,
} from "./mandate-scope";

export const MANDATE_OFFLINE_PROOF_VERSION = "mandate-proof@1" as const;
const MANDATE_LINK_TYP = "mandate-link+jws";
const MANDATE_USE_TYP = "mandate-use+jws";
/** A granted use is a stamp with `_tag` and `used_at` added. */
const STAMP_KEYS: ReadonlySet<string> = new Set(["id", "use_id", "root_id", "scope", "chain_digest", "attestation", "_tag", "used_at"]);
/** Every claim an issuer signs. One this code does not know may limit the stamp, so it is refused. */
const STAMP_CLAIMS: ReadonlySet<string> = new Set(["use_id", "mandate_id", "root_id", "scope", "chain_digest", "iat", "iss", "org_id"]);

const hasOnlyKeys = (value: Record<string, unknown>, allowed: ReadonlySet<string>): boolean => Object.keys(value).every((key) => allowed.has(key));

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const isNonNegInt = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= Number.MAX_SAFE_INTEGER;

export interface VerifyMandateProofOptions {
  /**
   * Public keys allowed to sign a root. A proof carries its own root key, so a valid signature does not say
   * whose it is: any other root is refused with `root_key_not_enrolled`. With neither this nor
   * `allowUnenrolledRoot`, every root is refused.
   */
  readonly enrolledRootKeys?: ReadonlyArray<unknown>;
  /** Accept a root signed by any key. Use it only where the result grants nothing. Ignored when `enrolledRootKeys` is set. */
  readonly allowUnenrolledRoot?: boolean;
  readonly requiredScope?: string;
  readonly expectedRpId?: string;
  readonly expectedOrigin?: string;
  readonly now?: number;
}

export type VerifyMandateProofResult =
  | {
      readonly ok: true;
      readonly rootDigest: string;
      readonly chainDigest: string;
      readonly depth: number;
      readonly scopes: ReadonlyArray<string>;
      readonly coveredBy: string | null;
      readonly rootKey: P256PublicJwk;
      readonly rootIat: number;
      readonly rootExp: number;
      /** The key the last holder in the chain signs with, when the chain names one. */
      readonly holderKey: P256PublicJwk | null;
    }
  | { readonly ok: false; readonly code: string; readonly detail: string };

function rootKeyProblem(root: P256PublicJwk, options: VerifyMandateProofOptions): string | null {
  const enrolled = options.enrolledRootKeys;
  if (enrolled === undefined) {
    return options.allowUnenrolledRoot === true ? null : "No enrolled root keys are configured: set enrolledRootKeys";
  }
  const match =
    Array.isArray(enrolled) &&
    enrolled.some((raw) => {
      const key = normalizeP256PublicJwk(raw);
      return key !== null && key.x === root.x && key.y === root.y;
    });
  return match ? null : "The Mandate root was not signed by an enrolled key";
}

export async function verifyMandateOfflineProof(
  proof: unknown,
  options: VerifyMandateProofOptions = {},
): Promise<VerifyMandateProofResult> {
  if (!isRecord(proof) || proof.version !== MANDATE_OFFLINE_PROOF_VERSION) {
    return { ok: false, code: "invalid_format", detail: `Expected version "${MANDATE_OFFLINE_PROOF_VERSION}"` };
  }
  const root = proof.root;
  const linksRaw = proof.links;
  if (!isRecord(root) || !Array.isArray(linksRaw) || !isRecord(root.request) || !isRecord(root.webauthn)) {
    return { ok: false, code: "invalid_structure", detail: "Missing root.request, root.webauthn, or links array" };
  }
  const req = root.request;
  if (
    typeof req.request_id !== "string" ||
    !isNonNegInt(req.iat) ||
    !isNonNegInt(req.exp) ||
    req.iat > req.exp ||
    !isNonNegInt(req.max_depth) ||
    !isNonNegInt(req.max_uses) ||
    !Array.isArray(req.scopes) ||
    req.scopes.length === 0 ||
    req.scopes.some((s) => typeof s !== "string" || parseMandateScope(s) === null)
  ) {
    return { ok: false, code: "invalid_structure", detail: "Malformed root.request claims" };
  }
  const rootScopes = req.scopes as ReadonlyArray<string>;
  for (const s of rootScopes) {
    const parsed = parseMandateScope(s)!;
    if (DIRECT_ROOT_ONLY_VERBS.has(parsed.verb) && (req.max_depth !== 0 || linksRaw.length !== 0)) {
      return { ok: false, code: "direct_root_only", detail: `Verb ${parsed.verb} forbids delegation` };
    }
  }
  const wa = root.webauthn;
  if (
    typeof wa.authenticatorData !== "string" ||
    typeof wa.clientDataJSON !== "string" ||
    typeof wa.signature !== "string"
  ) {
    return { ok: false, code: "invalid_structure", detail: "Malformed root.webauthn fields" };
  }

  const rootDigest = await sha256Base64Url(canonicalJson(req));
  const waRes = await verifyWebAuthnAssertion(
    {
      authenticatorData: wa.authenticatorData,
      clientDataJSON: wa.clientDataJSON,
      signature: wa.signature,
      ...(typeof wa.rpId === "string" ? { rpId: wa.rpId } : {}),
    },
    root.public_key_jwk,
    {
      expectedChallenge: rootDigest,
      ...(options.expectedRpId !== undefined ? { expectedRpId: options.expectedRpId } : {}),
      ...(options.expectedOrigin !== undefined ? { expectedOrigin: options.expectedOrigin } : {}),
    },
  );
  if (!waRes.ok) return waRes;
  const rootKey = normalizeP256PublicJwk(root.public_key_jwk);
  if (rootKey === null) return { ok: false, code: "invalid_public_key", detail: "Invalid root P-256 public key" };
  const unenrolled = rootKeyProblem(rootKey, options);
  if (unenrolled !== null) return { ok: false, code: "root_key_not_enrolled", detail: unenrolled };
  if (linksRaw.length > req.max_depth) {
    return { ok: false, code: "depth_exceeded", detail: "Delegation chain exceeds root max_depth" };
  }

  const digests: Array<string> = [rootDigest];
  let parent = {
    exp: req.exp,
    max_depth: req.max_depth,
    max_uses: req.max_uses,
    scopes: rootScopes,
    cnfJwk: isRecord(req.cnf) ? req.cnf.jwk : undefined,
  };
  let parentDigest = rootDigest;

  for (let i = 0; i < linksRaw.length; i++) {
    if (parent.max_depth === 0) return { ok: false, code: "depth_exceeded", detail: "Parent max_depth is 0" };
    if (parent.cnfJwk === undefined) return { ok: false, code: "missing_cnf_jwk", detail: "Missing parent cnf.jwk" };
    const jws = await verifyCompactEs256Jws(linksRaw[i], parent.cnfJwk, MANDATE_LINK_TYP);
    if (!jws.ok) return jws;
    const lp = jws.payload;
    if (
      typeof lp.parent_digest !== "string" ||
      !isNonNegInt(lp.iat) ||
      !isNonNegInt(lp.exp) ||
      lp.iat > lp.exp ||
      !isNonNegInt(lp.max_depth) ||
      !isNonNegInt(lp.max_uses) ||
      !Array.isArray(lp.scopes) ||
      lp.scopes.length === 0 ||
      lp.scopes.some((s) => typeof s !== "string" || parseMandateScope(s) === null)
    ) {
      return { ok: false, code: "invalid_structure", detail: `Malformed link[${i}] payload` };
    }
    if (lp.parent_digest !== parentDigest) {
      return { ok: false, code: "chain_link_broken", detail: `link[${i}].parent_digest mismatch` };
    }
    const linkScopes = lp.scopes as ReadonlyArray<string>;
    if (lp.max_depth >= parent.max_depth || lp.exp > parent.exp || lp.max_uses > parent.max_uses) {
      return { ok: false, code: "widened", detail: `link[${i}] widened expiry, depth, or uses` };
    }
    if (!linkScopes.every((child) => findCoveringMandateScope(parent.scopes, child) !== null)) {
      return { ok: false, code: "widened", detail: `link[${i}] widened scopes` };
    }
    const linkDigest = await sha256Base64Url(canonicalJson(lp));
    digests.push(linkDigest);
    parentDigest = linkDigest;
    parent = {
      exp: lp.exp,
      max_depth: lp.max_depth,
      max_uses: lp.max_uses,
      scopes: linkScopes,
      cnfJwk: isRecord(lp.cnf) ? lp.cnf.jwk : undefined,
    };
  }

  const now = options.now ?? Math.floor(Date.now() / 1000);
  if (!Number.isFinite(now) || now >= req.exp || now >= parent.exp) {
    return { ok: false, code: "expired", detail: `Mandate expired (now=${now})` };
  }
  let coveredBy: string | null = null;
  if (options.requiredScope !== undefined) {
    coveredBy = findCoveringMandateScope(parent.scopes, options.requiredScope);
    if (coveredBy === null) {
      return { ok: false, code: "not_covered", detail: "Leaf mandate scopes do not cover required scope" };
    }
  }
  const chainDigest = await sha256Base64Url(canonicalJson(digests));
  return {
    ok: true,
    rootDigest,
    chainDigest,
    depth: linksRaw.length,
    scopes: parent.scopes,
    coveredBy,
    rootKey,
    rootIat: req.iat,
    rootExp: req.exp,
    holderKey: normalizeP256PublicJwk(parent.cnfJwk),
  };
}

export type VerifyMandateStampResult =
  | { readonly verified: true; readonly kid: string; readonly chain_digest: string; readonly scope: string; readonly iss?: string }
  | { readonly verified: false; readonly reason: string };

export async function verifyMandateStamp(
  stamp: unknown,
  jwks: unknown,
  options: { requiredScope?: string; expectedOrgId?: string; expectedIssuer?: string } = {},
): Promise<VerifyMandateStampResult> {
  if (jwks === undefined || jwks === null || !isRecord(jwks) || !Array.isArray(jwks.keys)) {
    return { verified: false, reason: "jwks_unavailable" };
  }
  if (
    !isRecord(stamp) ||
    !hasOnlyKeys(stamp, STAMP_KEYS) ||
    typeof stamp.id !== "string" ||
    typeof stamp.use_id !== "string" ||
    typeof stamp.root_id !== "string" ||
    typeof stamp.scope !== "string" ||
    typeof stamp.chain_digest !== "string" ||
    typeof stamp.attestation !== "string"
  ) {
    return { verified: false, reason: "malformed" };
  }
  const parsed = parseCompactJws(stamp.attestation, 4096);
  if (parsed === null || parsed.header.alg !== "ES256" || parsed.header.typ !== MANDATE_USE_TYP || !parsed.header.kid) {
    return { verified: false, reason: "malformed" };
  }
  if (parsed.signature.length !== 64) return { verified: false, reason: "bad_signature" };
  const entry = jwks.keys.find((k) => isRecord(k) && k.kid === parsed.header.kid);
  const jwk = entry !== undefined ? normalizeP256PublicJwk(entry) : null;
  const key = jwk !== null ? await importP256VerifyKey(jwk) : null;
  if (key === null) return { verified: false, reason: "unknown_key" };
  const jwsRes = await verifyCompactEs256Jws(stamp.attestation, jwk);
  if (!jwsRes.ok) return { verified: false, reason: "bad_signature" };
  const p = jwsRes.payload;
  if (!hasOnlyKeys(p, STAMP_CLAIMS)) return { verified: false, reason: "malformed" };
  if (
    p.use_id !== stamp.use_id ||
    p.mandate_id !== stamp.id ||
    p.root_id !== stamp.root_id ||
    p.scope !== stamp.scope ||
    p.chain_digest !== stamp.chain_digest
  ) {
    return { verified: false, reason: "stamp_mismatch" };
  }
  if (options.expectedOrgId !== undefined && p.org_id !== options.expectedOrgId) {
    return { verified: false, reason: "stamp_mismatch" };
  }
  if (options.expectedIssuer !== undefined && p.iss !== options.expectedIssuer) {
    return { verified: false, reason: "stamp_mismatch" };
  }
  if (options.requiredScope !== undefined && !mandateScopeCovers(stamp.scope, options.requiredScope)) {
    return { verified: false, reason: "not_covered" };
  }
  return {
    verified: true,
    kid: parsed.header.kid,
    chain_digest: stamp.chain_digest,
    scope: stamp.scope,
    ...(typeof p.iss === "string" ? { iss: p.iss } : {}),
  };
}
