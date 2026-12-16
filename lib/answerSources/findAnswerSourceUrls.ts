import { getSocialCredits } from "@/lib/credits/getSocialCredits";
import { getSocialPostsOrNull } from "@/lib/instagram/getSocialPostsOrNull";
import { latestExternalUrl } from "@/lib/links/latestExternalUrl";
import { creditKeyUrls } from "./creditKeyUrls";
import { profileKeyUrls } from "./profileKeyUrls";
import { signalKeyUrls } from "./signalKeyUrls";

/**
 * The page or post behind each interview question. Credits and posts are each
 * read at most once, and only when some key needs them.
 *
 * @param artist - The artist the questions were put to.
 * @param artist.id - The artist's ID.
 * @param artist.name - The artist's name.
 * @param artist.instagram - The artist's Instagram handle.
 * @param keys - The stored question keys.
 * @returns A safe url for each key that could be placed. A key that couldn't is left out, never guessed.
 */
export async function findAnswerSourceUrls(
  artist: { id: string; name: string | null; instagram: string | null },
  keys: string[],
): Promise<Map<string, string>> {
  const asks = (kinds: string) => keys.some(k => new RegExp(`^social_(?:${kinds})_`).test(k));
  const [profile, credits, posts] = await Promise.all([
    profileKeyUrls(artist.id, keys),
    asks("statement|partnership|credit|same_post") ? getSocialCredits(artist.id) : null,
    asks("collaborator|music|theme|standout|audio") ? getSocialPostsOrNull(artist.id) : null,
  ]);
  const found = new Map<string, string>();
  for (const [key, value] of [
    ...profile,
    ...(credits ? creditKeyUrls(credits) : []),
    ...(posts ? signalKeyUrls(posts, artist.instagram ?? "", artist.name ?? "") : []),
  ]) {
    const url = latestExternalUrl(value);
    if (url && keys.includes(key) && !found.has(key)) found.set(key, url);
  }
  return found;
}
