import { VERSION_WORDS } from "@/lib/trackLinks/const";
import { extra } from "./titleMarkers";
export function hasVersionQualifier(text: string, start: number, end: number) {
  const left = text.slice(Math.max(0, start - 90), start);
  if (
    /\b(?:cover|version|remix|edit|rendition|remake|mix|rework)\s+of\s+(?:the\s+)?["“'‘]?$/iu.test(
      left,
    )
  )
    return true;
  const right = text.slice(end, end + 110).replace(/^["”'’)\]]+/u, "");
  // A bracket may include the remixer's name. A featuring credit by itself
  // does not change the recording. Look past the guest for a suffix too.
  const bracket = /^\s*[\[(]([^\])\n]{1,86})[\])]/u.exec(right);
  if (bracket && (VERSION_WORDS.test(bracket[1]) || extra.test(bracket[1]))) return true;
  const rest =
    bracket && /^(?:ft|feat|featuring)\b/i.test(bracket[1])
      ? right.slice(bracket[0].length)
      : right;
  if (/^\s*[-–—]\s*(?:[\p{L}\p{N}'’]+\s+){1,5}(?:remix|edit|mix|version)\b/iu.test(rest))
    return true;
  return /^(?:\s*[-‐‑–—:,([/]\s*|\s+)(?:the\s+)?(?:\d{4}\s+)?(?:instrumental|acoustic|remix|remaster(?:ed)?|live|stripped|demo|sped up|slowed|deluxe|unplugged|rework|radio (?:edit|mix|version)|(?:club|extended|dub|original|dance|night|alternate|single|album|studio)\s+(?:mix|version|edit))\b/iu.test(
    rest,
  );
}
