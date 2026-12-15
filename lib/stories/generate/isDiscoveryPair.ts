import { namesArtist } from "./namesArtist";

/**
 * Protect against a self-link or a truncated credit. Shared words alone cannot rule a
 * pairing out. Artist pages must name both overlapping acts independently. Recording
 * callers already have a checked subject and must bind the peer to that exact work.
 * Passing this filter still requires a separate source check for the relationship.
 */
export function isDiscoveryPair(
  owner: string,
  peer: string,
  artistPage?: string,
  scope: "artist" | "recording" = "artist",
): boolean {
  const words = (s: string): string[] =>
    s
      .normalize("NFKD")
      .toLowerCase()
      .replace(/(\p{Script=Latin})\p{M}+/gu, "$1")
      .match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  const a = words(owner);
  const b = words(peer);
  if (!a.length || !b.length || a.join("") === b.join("")) return false;
  const contains = (x: string[], y: string[]) =>
    (" " + x.join(" ") + " ").includes(" " + y.join(" ") + " ");
  if (contains(a, b)) return false;
  if (contains(b, a)) {
    // An ensemble can share a full name with another act. Require both as
    // independent mentions, plus an explicit relationship rather than an alias.
    if (
      !artistPage ||
      b.filter(
        word =>
          !a.includes(word) && !["the", "official", "music", "real", "dj", "vevo"].includes(word),
      ).length === 0
    )
      return false;
    if (
      /\b(?:aka|a\.k\.a|also known as|credited as|changed (?:its|their|his|her) name|under the name|alias|formerly)\b/iu.test(
        artistPage,
      )
    )
      return false;
    const escaped = peer
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")
      .replace(/\s+/gu, "\\s+");
    const separate = artistPage.replace(new RegExp(escaped, "giu"), " ");
    return (
      namesArtist(artistPage, peer) &&
      namesArtist(separate, owner) &&
      /\b(?:credits?|joins?|with|featur(?:ed|ing)|collaborat(?:ed|ion)|played|arranged|performed)\b/iu.test(
        artistPage,
      )
    );
  }
  if (scope === "recording" || artistPage === undefined || !b.some(word => a.includes(word)))
    return true;
  return namesArtist(artistPage, owner) && namesArtist(artistPage, peer);
}
