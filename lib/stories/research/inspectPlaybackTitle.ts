import { VERSION_WORDS } from "@/lib/trackLinks/const";

import { extra } from "./titleMarkers";
import { hasVersionQualifier } from "./hasVersionQualifier";
const fold = (term: string) => term.normalize("NFC").replace(/[’']/gu, "").toLowerCase();
const parts = (text: string) =>
  text.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*(?:[’'][\p{L}\p{N}\p{M}]+)*/gu)?.map(fold) ?? [];
function baseTitle(title: string) {
  for (const m of title.matchAll(/(?:[([]([^\])\n]{1,86})[\])]|(?:\s[-‐‑–—]\s)([^\n]{1,86})$)/gu)) {
    const label = m[1] ?? m[2];
    if (VERSION_WORDS.test(label) || extra.test(label)) return parts(title.slice(0, m.index));
  }
  return [];
}
// Whole tokens are insufficient when the "title" is part of an unrelated
// name, handle or URL. Preserve a source with both readings for inspection.
function embedded(text: string, start: number, end: number) {
  const left = text.slice(Math.max(0, start - 180), start);
  const right = text.slice(end, end + 12);
  return (
    /[\p{L}\p{N}][._‐‑-]$/u.test(left) ||
    /^[._‐‑-][\p{L}\p{N}]/u.test(right) ||
    /(?:@|https?:\/\/|www\.)[^\s<>()]*$/iu.test(left) ||
    right.startsWith("@")
  );
}

/** Find a title without mistaking a variant of that title for the target.
 * Explicit qualifiers take priority over unqualified mentions elsewhere.
 * These checks flag English version markers for review. No match proves identity.
 */
export function inspectPlaybackTitle(text: string, title?: string, billed: string[] = []) {
  const words = parts(title ?? "");
  if (!words.length) return null;
  const base = baseTitle(title ?? "");
  const tokens = Array.from(
    text.matchAll(
      /#[\p{L}\p{N}\p{M}_]+|[\p{L}\p{N}][\p{L}\p{N}\p{M}]*(?:[’'][\p{L}\p{N}\p{M}]+)*/gu,
    ),
  );
  const values = tokens.map(t => fold(t[0]));
  const tag = "#" + words.join("");
  const starts = (i: number, terms: string[]) => terms.every((term, k) => values[i + k] === term);
  const feat = words.findIndex(w => ["feat", "featuring", "ft"].includes(w));
  const main = words.slice(0, feat),
    guest = words.slice(feat + 1);
  const aliases = billed.map(parts).filter(a => a.length);
  const featuring = (i: number) =>
    ["feat", "ft", "featuring"].includes(values[i]) && starts(i + 1, guest);
  let first: number | undefined;
  for (let i = 0; i < tokens.length; i++) {
    let stop = 0;
    let exact = true;
    if (values[i].startsWith("#")) {
      if (values[i].replace(/_/g, "") !== tag) continue;
      stop = i + 1;
    } else if (starts(i, words)) {
      stop = i + words.length;
    } else if (
      words.length === 1 &&
      values[i] === words[0] + "s" &&
      /['’]s$/iu.test(tokens[i][0]) &&
      embedded(text, tokens[i].index, tokens[i].index + tokens[i][0].length)
    ) {
      // A full possessive name can precede a shortened reference to the same person.
      return { index: tokens[i].index, issue: "boundary" as const };
    } else if (base.length && starts(i, base)) {
      return { index: tokens[i].index, issue: "version" as const };
    } else {
      if (feat <= 0 || !guest.length || !starts(i, main)) continue;
      const by = i + feat;
      const artist =
        values[by] === "by"
          ? aliases.find(a => starts(by + 1, a) && featuring(by + 1 + a.length))
          : undefined;
      const guestIndex = artist ? by + 1 + artist.length : by;
      exact = featuring(guestIndex);
      stop = exact ? guestIndex + 1 + guest.length : by;
    }
    const index = tokens[i].index;
    const last = tokens[stop - 1];
    if (hasVersionQualifier(text, index, last.index + last[0].length))
      return { index, issue: "version" as const };
    if (exact && embedded(text, index, last.index + last[0].length))
      return { index, issue: "boundary" as const };
    if (exact) first ??= index;
  }
  return first === undefined ? null : { index: first, issue: null };
}
