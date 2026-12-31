/**
 * Chooses which attested checks run anyway. The seed comes from the CI run, which whoever wrote the
 * commit cannot know in advance, so changing the commit cannot steer the choice.
 */

import { canonicalJson, utf8Encode } from "./canonical";

declare const seedBrand: unique symbol;
export interface AuditSeed {
  readonly [seedBrand]: true;
  readonly material: string;
  /** 1 for a run's first attempt. */
  readonly attempt: number;
}

const RUN_NUMBER_RE = /^[1-9][0-9]{0,19}$/;

/** `null` outside a CI run. It takes no commit, so a seed cannot be built from one alone. */
export function auditSeedFromEnv(env: Readonly<Record<string, string | undefined>>): AuditSeed | null {
  const { GITHUB_RUN_ID: run = "", GITHUB_RUN_ATTEMPT: attempt = "", GATES_AUDIT_SEED: secret = "" } = env;
  if (!RUN_NUMBER_RE.test(run) || !RUN_NUMBER_RE.test(attempt)) return null;
  return { material: canonicalJson([run, attempt, secret]), attempt: Number(attempt) } as AuditSeed;
}

export interface AuditSubject {
  readonly check_id: string;
  readonly inputs_sha: string;
  readonly subject_sha: string;
}

/**
 * Whether this check is one of the `rate` share that runs despite a valid record. A re-run of the
 * same workflow run samples every audited check: re-running must not be a second draw.
 */
export async function sampledForAudit(seed: AuditSeed, rate: number, subject: AuditSubject): Promise<boolean> {
  if (rate <= 0) return false;
  if (rate >= 1 || seed.attempt > 1) return true;
  const key = await crypto.subtle.importKey("raw", utf8Encode(seed.material), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const message = utf8Encode(canonicalJson([subject.check_id, subject.inputs_sha, subject.subject_sha]));
  const mac = new DataView(await crypto.subtle.sign("HMAC", key, message));
  return mac.getUint32(0) / 2 ** 32 < rate;
}
