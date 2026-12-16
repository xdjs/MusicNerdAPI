import { namesArtist } from "../generate/namesArtist";

const prefix =
  /(?:^|[.!?\n]\s*)((?:\p{Lu}[\p{L}\p{M}'’.-]*[ \t]+){0,3}\p{Lu}[\p{L}\p{M}'’.-]*)\s*:/gu;
const fold = (s: string) =>
  s
    .normalize("NFC")
    .replace(/[ \t]+/gu, " ")
    .toLowerCase();

/** Hold shortened speaker labels. Never expand a fragment by guessing a person's identity. */
export function truncatedAttribution(
  copy: string,
  document: string,
  subject: string | null | undefined,
  artists: readonly string[],
) {
  const original = fold(document);
  for (const [, label] of copy.normalize("NFC").matchAll(prefix)) {
    const tag = fold(label);
    if (tag.length < 3 || namesArtist(original, tag) || namesArtist(fold(subject ?? ""), tag))
      continue;
    if (artists.some(artist => fold(artist) === tag)) continue;
    if (
      artists.some(
        artist => fold(artist).startsWith(tag) && /^\p{L}/u.test(fold(artist).slice(tag.length)),
      )
    )
      return true;
    if (!tag.includes(" ")) continue;
    const escaped = tag.replace(/[.*+?^$()|[\]{}\\]/gu, "\\$&");
    if (new RegExp("(?:^|[^\\p{L}\\p{N}])" + escaped + "\\p{L}", "u").test(original)) return true;
  }
  return false;
}
