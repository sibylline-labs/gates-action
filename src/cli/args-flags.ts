/** Flag reading shared by the command parsers. */

import { GatesError } from "../core/errors";

export function takeValue(argv: ReadonlyArray<string>, index: number, flag: string, inlineVal?: string): { value: string; nextIndex: number } {
  if (inlineVal !== undefined) return { value: inlineVal, nextIndex: index };
  const next = argv[index + 1];
  if (next === undefined || next.startsWith("--")) {
    throw new GatesError("invalid_arguments", `Flag ${flag} requires a value`);
  }
  return { value: next, nextIndex: index + 1 };
}

export function splitFlag(raw: string): { flag: string; inline?: string } {
  if (!raw.startsWith("--")) return { flag: raw };
  const eq = raw.indexOf("=");
  if (eq === -1) return { flag: raw };
  return { flag: raw.slice(0, eq), inline: raw.slice(eq + 1) };
}
