/**
 * `inputs` on a `check-pack@1` shell check: what the check reads, declared so its result can be
 * addressed by content. Unknown keys are refused, because a misspelt one would leave a file out.
 */

import { GatesError } from "./errors";

export interface CheckEnvProfile {
  /** Programs whose exact version the result depends on, each answering `--version`. */
  readonly runtime: ReadonlyArray<string>;
  /** Refuse to address the check on any other platform, such as `linux-x64`. */
  readonly os_arch?: string;
  readonly env_allowlist?: ReadonlyArray<string>;
}

export interface CheckInputs {
  /** A workspace directory. The workspace packages it depends on, directly or not, are inputs too. */
  readonly workspace_package?: string;
  readonly paths?: ReadonlyArray<string>;
  readonly env_profile: CheckEnvProfile;
}

const INPUT_KEYS: ReadonlySet<string> = new Set(["workspace_package", "paths", "env_profile"]);
const PROFILE_KEYS: ReadonlySet<string> = new Set(["runtime", "os_arch", "env_allowlist"]);
const LIST_MAX = 256;
const RUNTIME_RE = /^[A-Za-z0-9][A-Za-z0-9._+-]{0,63}$/;
const ENV_NAME_RE = /^[A-Za-z_][A-Za-z0-9_]{0,127}$/;
const OS_ARCH_RE = /^(?:linux|darwin|windows)-(?:x64|arm64)$/;
/** With these a check could ask for an identity token itself, and sign whatever it liked. */
export const SIGNING_ENV_RE = /^ACTIONS_ID_TOKEN_REQUEST_/i;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isInside = (path: string): boolean => !/[\\\0]/.test(path) && path.split("/").every((part) => part !== "" && part !== "." && part !== "..");

export function validateCheckInputs(raw: unknown, ctx: string): CheckInputs {
  const refuse = (detail: string): never => {
    throw new GatesError("pack_invalid", `${ctx}${detail}`);
  };
  const list = (value: unknown, key: string, ok: (item: string) => boolean): ReadonlyArray<string> => {
    if (!Array.isArray(value) || value.length === 0 || value.length > LIST_MAX || !value.every((x) => typeof x === "string" && ok(x))) {
      refuse(`.${key} must be a list of 1 to ${LIST_MAX} valid entries`);
    }
    return value as ReadonlyArray<string>;
  };
  if (!isRecord(raw)) return refuse(" must be an object");
  const unknown = Object.keys(raw).find((key) => !INPUT_KEYS.has(key));
  if (unknown !== undefined) refuse(` has an unknown key ${JSON.stringify(unknown)}`);
  const { workspace_package, paths, env_profile } = raw;
  if (workspace_package === undefined && paths === undefined) refuse(" needs workspace_package or paths");
  if (workspace_package !== undefined && (typeof workspace_package !== "string" || !isInside(workspace_package))) {
    refuse(".workspace_package must be a directory inside the repository");
  }
  if (!isRecord(env_profile)) return refuse(".env_profile is required: name the runtimes the check depends on");
  const unknownEnv = Object.keys(env_profile).find((key) => !PROFILE_KEYS.has(key));
  if (unknownEnv !== undefined) refuse(`.env_profile has an unknown key ${JSON.stringify(unknownEnv)}`);
  const { os_arch, env_allowlist } = env_profile;
  if (os_arch !== undefined && (typeof os_arch !== "string" || !OS_ARCH_RE.test(os_arch))) refuse('.env_profile.os_arch must look like "linux-x64"');
  return {
    ...(workspace_package !== undefined ? { workspace_package: workspace_package as string } : {}),
    ...(paths !== undefined ? { paths: list(paths, "paths", (p) => isInside(p.replace(/^!/, ""))) } : {}),
    env_profile: {
      runtime: list(env_profile.runtime, "env_profile.runtime", (name) => RUNTIME_RE.test(name)),
      ...(os_arch !== undefined ? { os_arch: os_arch as string } : {}),
      ...(env_allowlist !== undefined
        ? { env_allowlist: list(env_allowlist, "env_profile.env_allowlist", (name) => ENV_NAME_RE.test(name) && !SIGNING_ENV_RE.test(name)) }
        : {}),
    },
  };
}
