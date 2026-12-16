import { getArtistLinks } from "@/lib/artists/getArtistLinks";
import type { ArtistRow } from "@/lib/artists/types";
import { getProfileLinks } from "@/lib/links/getProfileLinks";
import type { NewStory } from "@/lib/stories/generate/types";

const VERBS: Record<string, string> = {
  bandcamp: "Buy on",
  inprocess: "Collect on",
  kickstarter: "Back on",
  patreon: "Join on",
};

/**
 * The last story: how to support the artist, from the profile's own Support links (Pete's rule:
 * feature an artist only with a way to support them). None when the artist has no support link.
 *
 * Shows the artist's own photo; none without one, since every story shows a photo.
 *
 * @param artist - The artist.
 * @param photo - The artist's own photo, already copied (`storyPhotoOf`), or null.
 * @returns The support story, or null.
 */
export async function buildSupportStory(
  artist: ArtistRow,
  photo: string | null,
): Promise<NewStory | null> {
  if (!photo) return null;
  const link = getProfileLinks(artist, await getArtistLinks(artist), "support")[0];
  if (!link) return null;
  const name = artist.name?.trim() || "this artist";
  return {
    kind: "support",
    headline: `Support ${name} directly`,
    text: `${link.label} is where ${name}'s music and work can be bought or backed.`,
    sourceUrl: null,
    sourceTitle: null,
    imageUrl: photo,
    ctaLabel: `${VERBS[link.siteName] ?? "Support on"} ${link.label}`,
    ctaUrl: link.href,
  };
}
