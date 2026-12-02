import { ArtistLinkConflictError } from "@/lib/artistLinks/ArtistLinkConflictError";
import { submitPlatformLink } from "@/lib/artistLinkSubmission/submitPlatformLink";
import { suggestArtistDestination } from "@/lib/artistLinkSubmission/suggestArtistDestination";
import type { RefusedArtistLink, SubmittedArtistLink } from "@/lib/artistLinkSubmission/types";
import type { ArtistRow } from "@/lib/artists/types";
import { parseMusicDestination } from "@/lib/musicLinks/parseMusicDestination";

const LORE_PLATFORMS = ["apple_music", "beatport"];

/**
 * A contributor suggests a link, as MusicNerdWeb's `addArtistData` did. A song
 * or album is refused; an Apple Music or Beatport artist page goes to Lore;
 * anything else is filed as a platform link (`submitPlatformLink`).
 *
 * @param artist - The artist row.
 * @param userId - The signed-in contributor.
 * @param url - The submitted URL.
 * @returns What was saved, or a 400/409 refusal. Throws on anything else.
 */
export async function submitArtistLink(
  artist: ArtistRow,
  userId: string,
  url: string,
): Promise<SubmittedArtistLink | RefusedArtistLink> {
  const destination = parseMusicDestination(url);
  if (destination?.kind === "release")
    return { status: 400, error: "Add an artist profile link, not a song or album." };
  try {
    if (destination?.kind === "artist" && LORE_PLATFORMS.includes(destination.platform)) {
      const { platform, label } = await suggestArtistDestination(artist.id, userId, url);
      return {
        approved: false,
        siteName: platform,
        platformName: label,
        message: "Thanks for adding, the artist or an admin can review this link in Lore",
      };
    }
    return await submitPlatformLink(artist, userId, url);
  } catch (e) {
    if (e instanceof ArtistLinkConflictError) return { status: 409, error: e.message };
    throw e;
  }
}
