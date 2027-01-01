/**
 * Readers for the untrusted objects inside a `mandate-proof@1` bundle. Each returns `null` for a malformed
 * object and for one with a key the spec does not declare: that key may limit the grant, so it is never ignored.
 */

import { normalizeP256PublicJwk, type P256PublicJwk } from "./mandate-crypto";
import { parseMandateScope } from "./mandate-scope";

const keySet = (...keys: ReadonlyArray<string>): ReadonlySet<string> => new Set(keys);

const PROOF_KEYS = keySet("version", "root", "links");
const ROOT_KEYS = keySet("request", "public_key_jwk", "webauthn");
const ASSERTION_KEYS = keySet("rpId", "credentialId", "authenticatorData", "clientDataJSON", "signature");
const TERM_KEYS = ["iat", "exp", "max_depth", "max_uses", "scopes", "principal", "cnf"] as const;
const REQUEST_KEYS = keySet("request_id", ...TERM_KEYS);
const LINK_KEYS = keySet("parent_digest", ...TERM_KEYS);
const LINK_HEADER_KEYS = keySet("alg", "typ", "kid");
const MEMBER_KEYS = keySet("_tag", "member_id");
const SESSION_KEYS = keySet("_tag", "session_id");
const CNF_KEYS = keySet("jwk");
const PUBLIC_JWK_KEYS = keySet("kty", "crv", "x", "y", "kid", "alg", "use");

export const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export const hasOnlyKeys = (value: Readonly<Record<string, unknown>>, allowed: ReadonlySet<string>): boolean =>
  Object.keys(value).every((key) => allowed.has(key));

const isNonNegInt = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= Number.MAX_SAFE_INTEGER;

const isOptionalString = (v: unknown): v is string | undefined => v === undefined || typeof v === "string";

/** Whether a proof's key holds only what the spec declares. A member of the wrong type could hide a limit too. */
function isClosedPublicJwk(jwk: Readonly<Record<string, unknown>>): boolean {
  const { kid, alg, use } = jwk;
  if (!hasOnlyKeys(jwk, PUBLIC_JWK_KEYS) || (alg !== undefined && alg !== "ES256") || (use !== undefined && use !== "sig")) return false;
  return kid === undefined || (typeof kid === "string" && kid.length > 0 && kid.length <= 128);
}

/** What a root request or a link grants its holder. */
export interface MandateTerms {
  readonly iat: number;
  readonly exp: number;
  readonly max_depth: number;
  readonly max_uses: number;
  readonly scopes: ReadonlyArray<string>;
  /** The key that may sign the next link, when the grant names one. */
  readonly holderKey: P256PublicJwk | null;
}

export interface RootAssertion {
  readonly authenticatorData: string;
  readonly clientDataJSON: string;
  readonly signature: string;
  readonly rpId?: string;
}

export interface ProofParts {
  readonly request: Readonly<Record<string, unknown>>;
  readonly webauthn: Readonly<Record<string, unknown>>;
  readonly publicKeyJwk: unknown;
  readonly links: ReadonlyArray<unknown>;
}

/** The parts of a bundle. An invalid root key is left to the signature check, which names it `invalid_public_key`. */
export function readProofParts(proof: Readonly<Record<string, unknown>>): ProofParts | null {
  const { root, links } = proof;
  if (!hasOnlyKeys(proof, PROOF_KEYS) || !isRecord(root) || !hasOnlyKeys(root, ROOT_KEYS) || !Array.isArray(links)) return null;
  const { request, webauthn, public_key_jwk: publicKeyJwk } = root;
  if (!isRecord(request) || !isRecord(webauthn)) return null;
  if (isRecord(publicKeyJwk) && normalizeP256PublicJwk(publicKeyJwk) !== null && !isClosedPublicJwk(publicKeyJwk)) return null;
  return { request, webauthn, publicKeyJwk, links };
}

export function readRootAssertion(raw: Readonly<Record<string, unknown>>): RootAssertion | null {
  const { authenticatorData, clientDataJSON, signature, rpId } = raw;
  if (!hasOnlyKeys(raw, ASSERTION_KEYS) || !isOptionalString(raw.credentialId) || !isOptionalString(rpId)) return null;
  if (typeof authenticatorData !== "string" || typeof clientDataJSON !== "string" || typeof signature !== "string") return null;
  return { authenticatorData, clientDataJSON, signature, ...(rpId !== undefined ? { rpId } : {}) };
}

const isMember = (v: unknown): boolean =>
  isRecord(v) && hasOnlyKeys(v, MEMBER_KEYS) && v._tag === "member" && typeof v.member_id === "string";

const isSession = (v: unknown): boolean =>
  isRecord(v) && hasOnlyKeys(v, SESSION_KEYS) && v._tag === "session" && typeof v.session_id === "string";

function readHolderKey(cnf: unknown): P256PublicJwk | null {
  if (!isRecord(cnf) || !hasOnlyKeys(cnf, CNF_KEYS) || !isRecord(cnf.jwk) || !isClosedPublicJwk(cnf.jwk)) return null;
  return normalizeP256PublicJwk(cnf.jwk);
}

function readTerms(raw: Readonly<Record<string, unknown>>): MandateTerms | null {
  const { iat, exp, max_depth, max_uses, scopes } = raw;
  if (!isNonNegInt(iat) || !isNonNegInt(exp) || iat > exp || !isNonNegInt(max_depth) || !isNonNegInt(max_uses) || max_uses === 0) return null;
  if (!Array.isArray(scopes) || scopes.length === 0 || scopes.some((s) => parseMandateScope(s) === null)) return null;
  const holderKey = raw.cnf === undefined ? null : readHolderKey(raw.cnf);
  if (raw.cnf !== undefined && holderKey === null) return null;
  return { iat, exp, max_depth, max_uses, scopes, holderKey };
}

/** The claims a person signed with a passkey. Only a member can be the root's principal. */
export function readRootRequest(raw: Readonly<Record<string, unknown>>): MandateTerms | null {
  if (!hasOnlyKeys(raw, REQUEST_KEYS) || typeof raw.request_id !== "string") return null;
  return raw.principal === undefined || isMember(raw.principal) ? readTerms(raw) : null;
}

/** One delegation link, from a JWS whose signature the caller has verified. */
export function readLink(
  header: Readonly<Record<string, unknown>>,
  raw: Readonly<Record<string, unknown>>,
): (MandateTerms & { readonly parentDigest: string }) | null {
  if (!hasOnlyKeys(header, LINK_HEADER_KEYS) || !hasOnlyKeys(raw, LINK_KEYS) || typeof raw.parent_digest !== "string") return null;
  if (raw.principal !== undefined && !isMember(raw.principal) && !isSession(raw.principal)) return null;
  const terms = readTerms(raw);
  return terms === null ? null : { ...terms, parentDigest: raw.parent_digest };
}
