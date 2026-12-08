/**
 * Whether a page names the artist as a whole word, MNTV's identity check for search results.
 * Unlike MNTV's loose filter, a page that doesn't name the artist is dropped even when that
 * leaves nothing: a wrong-artist page is worse than no page.
 *
 * @param text - The page's title and text.
 * @param artistName - The artist.
 * @returns True when the full name appears with word boundaries.
 */
export function namesArtist(text: string, artistName: string): boolean {
  const name = artistName.trim();
  if (!name) return false;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}($|[^\\p{L}\\p{N}])`, "iu").test(text);
}
