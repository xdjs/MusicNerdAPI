import type { ArtistRow } from "@/lib/artists/types";
import { fetchOgPreview } from "@/lib/pages/fetchOgPreview";
import { copyStoryImage } from "@/lib/stories/generate/copyStoryImage";
import { findArtistByName } from "@/lib/stories/generate/findArtistByName";
import { recommendationLink } from "@/lib/stories/generate/recommendationLink";
import { storyPhotoOf } from "@/lib/stories/generate/storyPhotoOf";
import type { NewStory, StoryCitation, StoryDraft } from "@/lib/stories/generate/types";

/**
 * A checked draft as a story to save, or null when it has no photo: every story shows one
 * (Sweetman, 2026-12-09). The photo is the cited page's, copied to our storage. Failing that,
 * an artist, track or album story shows the artist's own photo and a discovery story its pick's; a discovery
 * story never shows the artist's photo (MNTV's did, about the wrong person).
 *
 * @param draft - The supported draft.
 * @param page - Its cited page.
 * @param artist - The artist the stories are about.
 * @param artistPhoto - The artist's own photo, already copied (`storyPhotoOf`), or null.
 * @returns The story, or null.
 */
export async function toNewStory(
  draft: StoryDraft,
  page: StoryCitation,
  artist: ArtistRow,
  artistPhoto: string | null,
): Promise<NewStory | null> {
  // The vault and Exa often hold no image for a page that has one; read the page's own.
  const image = page.image ?? (await fetchOgPreview(page.url)).imageUrl;
  const copied = image ? await copyStoryImage(image, artist.id) : null;
  const pick = draft.recommendedArtist;
  const found = pick ? await findArtistByName(pick) : null;
  const fallback =
    draft.kind !== "discovery" ? artistPhoto : found ? await storyPhotoOf(found, artist.id) : null;
  const imageUrl = copied ?? fallback;
  if (!imageUrl) return null;
  return {
    ...(page.origin ? { origin: page.origin } : {}),
    kind: draft.kind,
    headline: draft.headline,
    text: draft.text,
    sourceUrl: page.url,
    sourceTitle: page.title || new URL(page.url).hostname.replace(/^www\./, ""),
    imageUrl,
    ctaLabel: pick ? "Play" : null,
    ctaUrl: pick ? recommendationLink(pick, found) : null,
  };
}
