import { matchPlatformArtistUrl } from "@/lib/musicbrainz/matchPlatformArtistUrl";
import type { MusicPlatform } from "@/lib/musicPlatform/types";

/**
 * From a MusicBrainz artist's URLs, the one profile on the target platform.
 * The entry must hold exactly the source URL just verified, and exactly one
 * URL for one target id; anything else abstains.
 *
 * @param urls - The artist's URLs.
 * @param source - The submitted platform, id and its canonical URL.
 * @param source.platform - The submitted platform.
 * @param source.platformId - The submitted id.
 * @param source.url - The submitted id's canonical URL.
 * @param targetPlatform - The other platform.
 * @returns The target id and its URL, or null.
 */
export function pickCounterpartUrl(
  urls: string[],
  source: { platform: MusicPlatform; platformId: string; url: string },
  targetPlatform: MusicPlatform,
): { platformId: string; url: string } | null {
  const relations = urls.map(url => ({
    url,
    source: matchPlatformArtistUrl(url, source.platform),
    target: matchPlatformArtistUrl(url, targetPlatform),
  }));
  if (relations.some(r => r.source.status === "invalid" || r.target.status === "invalid"))
    return null;

  const sourceUrls = new Set(
    relations.flatMap(r =>
      r.source.status === "valid" ? [`${r.source.platformId} ${r.url}`] : [],
    ),
  );
  if (sourceUrls.size !== 1 || !sourceUrls.has(`${source.platformId} ${source.url}`)) return null;

  const targets = new Map<string, Set<string>>();
  for (const r of relations)
    if (r.target.status === "valid")
      targets.set(r.target.platformId, (targets.get(r.target.platformId) ?? new Set()).add(r.url));
  if (targets.size !== 1) return null;
  const [[platformId, targetUrls]] = [...targets];
  return targetUrls.size === 1 ? { platformId, url: [...targetUrls][0] } : null;
}
