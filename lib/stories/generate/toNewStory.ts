import type { ArtistRow } from "@/lib/artists/types";
import { storyPagePhoto } from "./storyPagePhoto";
import { findArtistByName } from "@/lib/stories/generate/findArtistByName";
import { recommendationLink } from "@/lib/stories/generate/recommendationLink";
import { storyPhotoOf } from "@/lib/stories/generate/storyPhotoOf";
import type { NewStory, StoryCitation, StoryDraft } from "@/lib/stories/generate/types";

/**
 * A checked draft as a story to save, or null when it has no photo: every artist, album and
 * discovery story shows one (Sweetman, 2026-12-09). The photo is the cited page's, copied to our storage. Failing that,
 * an artist, track or album story shows the artist's own photo and a discovery story its pick's; a discovery
 * story never shows the artist's photo (MNTV's did, about the wrong person). A track story with
 * no photo at all is still saved, with none (Pete, 2026-12-21): a story about the song was
 * being thrown away for want of a picture, and a player shows the album's cover behind it.
 *
 * @param draft - The supported draft.
 * @param page - Its cited page.
 * @param artist - The artist the stories are about.
 * @param artistPhoto - The artist's own photo, copied once for all stories.
 * @param photos - Only shared by checked drafts of this job.
 * @returns The story, or null.
 */
export async function toNewStory(
  draft: StoryDraft,
  page: StoryCitation,
  artist: ArtistRow,
  artistPhoto: string | null | Promise<string | null>,
  photos = new Map<string, Promise<string | null>>(),
): Promise<NewStory | null> {
  const copied = await storyPagePhoto(page, artist.id, photos);
  const pick = draft.recommendedArtist;
  const found = pick ? await findArtistByName(pick) : null;
  const imageUrl =
    copied ??
    (draft.kind !== "discovery"
      ? await artistPhoto
      : found
        ? await storyPhotoOf(found, artist.id)
        : null);
  // A song's story is kept without one: the player is holding the album's cover.
  if (!imageUrl && draft.kind !== "track") return null;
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
