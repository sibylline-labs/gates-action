/**
 * Append-only comparison of a surface's class vocabulary (Markdown). A change
 * is tighter only when it leaves the base text intact and appends whole new
 * `## <ID>: <title>` sections; anything else is wider.
 */

import type { FileState, MonotoneVerdict } from "./policy-monotone";

const CLASS_HEADING = /^##[ \t]+(?:Class[ \t]+)?([A-Z]+[0-9]+)(?:[ \t]+[—–-]|:)/;
const TOP_HEADING = /^ {0,3}#{1,2}(?:[ \t]|$)/;
const SETEXT_UNDERLINE = /^ {0,3}(?:=+|-+)[ \t]*$/;
const FENCE = /^ {0,3}(`{3,}|~{3,})(.*)$/;

interface Outline {
  readonly ids: ReadonlyArray<string>;
  /** A heading that is not a class heading, or a fence left open. */
  readonly stray: boolean;
  readonly unclosed: boolean;
}

function outline(markdown: string): Outline {
  const ids: Array<string> = [];
  let stray = false;
  let fence: string | undefined;
  let previous = "";
  for (const line of markdown.split(/\r\n|\n|\r/)) {
    const mark = FENCE.exec(line);
    if (fence !== undefined) {
      if (mark !== null && mark[1]!.startsWith(fence) && mark[2]!.trim() === "") fence = undefined;
      previous = "";
      continue;
    }
    if (mark !== null && !(mark[1]!.startsWith("`") && mark[2]!.includes("`"))) {
      fence = mark[1]!;
      continue;
    }
    const id = CLASS_HEADING.exec(line)?.[1];
    if (id !== undefined) ids.push(id);
    else if (TOP_HEADING.test(line) || (previous.trim() !== "" && SETEXT_UNDERLINE.test(line))) stray = true;
    previous = line;
  }
  return { ids, stray, unclosed: fence !== undefined };
}

const normalise = (text: string): string => text.replace(/\r\n/g, "\n").replace(/\n+$/, "");

export function classifyVocabulary(base: FileState, head: FileState): { readonly verdict: MonotoneVerdict | "same"; readonly detail: string } {
  const wider = (detail: string) => ({ verdict: "wider" as const, detail });
  if (base.kind === "symlink" || head.kind === "symlink") return wider("is a symlink, whose target is not compared");
  if (head.kind === "absent") return base.kind === "absent" ? { verdict: "same", detail: "absent" } : wider("deleted");
  if (base.kind === "absent") return { verdict: "tighter", detail: "added" };
  const before = normalise(base.text);
  const after = normalise(head.text);
  if (before === after) return { verdict: "same", detail: "unchanged" };
  if (before !== "" && !after.startsWith(`${before}\n`)) return wider("existing text changed; only appended classes tighten");
  const tail = after.slice(before.length).replace(/^\n+/, "");
  const added = outline(tail);
  if (outline(before).unclosed || added.unclosed) return wider("has an unclosed code fence");
  if (!CLASS_HEADING.test(tail) || added.stray) return wider("text added outside a new class section");
  const ids = outline(after).ids;
  const repeated = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (repeated.length > 0) return wider(`repeats class ${repeated.join(", ")}`);
  return { verdict: "tighter", detail: `classes added: ${added.ids.join(", ")}` };
}
