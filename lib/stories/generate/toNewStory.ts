import { customImageUrl } from "@/lib/artists/customImageUrl";
import type { ArtistRow } from "@/lib/artists/types";
import { fetchOgPreview } from "@/lib/pages/fetchOgPreview";
import { copyStoryImage } from "@/lib/stories/generate/copyStoryImage";
import { recommendationLink } from "@/lib/stories/generate/recommendationLink";
import type { NewStory, StoryCitation, StoryDraft } from "@/lib/stories/generate/types";

/**
 * A checked draft as a story to save. The photo is the cited page's, copied to our storage;
 * an artist story falls back to the artist's own photo. A discovery story never uses the
 * artist's photo (MNTV's did, captioned as the wrong person).
 *
 * @param draft - The supported draft.
 * @param page - Its cited page.
 * @param artist - The artist the set is about.
 * @returns The story.
 */
export async function toNewStory(
  draft: StoryDraft,
  page: StoryCitation,
  artist: ArtistRow,
): Promise<NewStory> {
  // The vault and Exa often hold no image for a page that has one; read the page's own.
  const image = page.image ?? (await fetchOgPreview(page.url)).imageUrl;
  const copied = image ? await copyStoryImage(image, artist.id) : null;
  // The artist's own photo goes through the same checks: a placeholder pixel is no photo.
  const own = customImageUrl(artist.customImage);
  const fallback =
    !copied && draft.kind === "artist" && own ? await copyStoryImage(own, artist.id) : null;
  const pick = draft.recommendedArtist;
  return {
    kind: draft.kind,
    headline: draft.headline,
    text: draft.text,
    sourceUrl: page.url,
    sourceTitle: page.title || new URL(page.url).hostname.replace(/^www\./, ""),
    imageUrl: copied ?? fallback,
    ctaLabel: pick ? "Play" : null,
    ctaUrl: pick ? await recommendationLink(pick) : null,
  };
}
