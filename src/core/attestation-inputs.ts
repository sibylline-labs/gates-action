/**
 * `inputs_sha` and `env_digest`: the two content addresses that say a check would see
 * the same files and the same environment again.
 *
 * Both hash canonical JSON, and both sort by UTF-16 code unit. `localeCompare` depends on
 * the host's locale data, so it can order the same paths differently on two hosts.
 */

import { canonicalJson, sha256Hex } from "./canonical";
import { GatesError } from "./errors";

export const GATE_INPUTS_SCHEMA = "gate-inputs@1" as const;
export const GATE_ENV_SCHEMA = "gate-env@1" as const;
export const INPUT_FILES_MAX = 100_000;

export interface InputFile {
  /** Repository-relative path with `/` separators. */
  readonly path: string;
  /** Git file mode: `100644`, `100755`, or `120000` for a symbolic link. */
  readonly mode: string;
  /** Git blob object id of the committed content. */
  readonly blob_sha: string;
}

export interface EnvProfile {
  /** Normalised platform, such as `linux-x64`. Kernel and distribution versions are left out. */
  readonly os_arch: string;
  /** Exact version of each runtime the check declares, such as `{ bun: "1.4.4" }`. */
  readonly runtimes: Readonly<Record<string, string>>;
  /** Value of each allowlisted variable; `null` when it is unset, which differs from empty. */
  readonly env: Readonly<Record<string, string | null>>;
}

const MODE_RE = /^(?:100644|100755|120000)$/;
const BLOB_SHA_RE = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const OS_ARCH_RE = /^(?:linux|darwin|windows)-(?:x64|arm64)$/;
const VERSION_RE = /^[0-9]+(?:\.[0-9A-Za-z+-]+)+$/;

export function compareCodeUnits(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function isRepoRelative(path: string): boolean {
  if (path.length === 0 || path.includes("\\") || path.includes("\0")) return false;
  return path.split("/").every((segment) => segment !== "" && segment !== "." && segment !== "..");
}

/**
 * Digest of a check's definition and every file it reads.
 * An empty file list is refused: it would hash to a constant that matches every commit.
 */
export async function computeInputsSha(input: {
  /** The check as declared: its id, command and input patterns. */
  readonly check: Readonly<Record<string, unknown>>;
  readonly files: ReadonlyArray<InputFile>;
}): Promise<string> {
  if (input.files.length === 0) {
    throw new GatesError("attestation_invalid", "A check with no input files cannot be content-addressed");
  }
  if (input.files.length > INPUT_FILES_MAX) {
    throw new GatesError("attestation_invalid", `A check may declare at most ${INPUT_FILES_MAX} input files`);
  }
  const sorted = [...input.files].sort((a, b) => compareCodeUnits(a.path, b.path));
  sorted.forEach((file, i) => {
    if (!isRepoRelative(file.path)) {
      throw new GatesError("attestation_invalid", `Input path must be repository-relative: ${JSON.stringify(file.path)}`);
    }
    if (!MODE_RE.test(file.mode)) {
      throw new GatesError("attestation_invalid", `Input ${file.path} must be a regular file or a symbolic link`);
    }
    if (!BLOB_SHA_RE.test(file.blob_sha)) {
      throw new GatesError("attestation_invalid", `Input ${file.path} has a malformed git blob id`);
    }
    if (i > 0 && sorted[i - 1]!.path === file.path) {
      throw new GatesError("attestation_invalid", `Input ${file.path} is listed twice`);
    }
  });
  return sha256Hex(
    canonicalJson({
      schema: GATE_INPUTS_SCHEMA,
      check: input.check,
      files: sorted.map((file) => [file.path, file.mode, file.blob_sha]),
    }),
  );
}

/** Digest of the declared environment. It holds only what the check names. */
export async function computeEnvDigest(profile: EnvProfile): Promise<string> {
  if (!OS_ARCH_RE.test(profile.os_arch)) {
    throw new GatesError("attestation_invalid", `os_arch must look like "linux-x64", got ${JSON.stringify(profile.os_arch)}`);
  }
  for (const [name, version] of Object.entries(profile.runtimes)) {
    if (!VERSION_RE.test(version)) {
      throw new GatesError("attestation_invalid", `Runtime ${name} needs an exact version, got ${JSON.stringify(version)}`);
    }
  }
  return sha256Hex(
    canonicalJson({
      schema: GATE_ENV_SCHEMA,
      os_arch: profile.os_arch,
      runtimes: profile.runtimes,
      env: profile.env,
    }),
  );
}
