import { resolveArtistMapping } from "@/lib/mcp/resolveArtistMapping";
import { appleSongOwner } from "@/lib/recordings/appleSongOwner";
import type { Recording } from "@/lib/recordings/types";
import { songTitleSaid } from "@/lib/stories/songTitleSaid";

const said = (name: string) =>
  name
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/**
 * Remembers an artist's Apple Music ID once a recording has led to them, so their next
 * Apple Music play needs no other service. Saved only when nothing is in doubt: the
 * recording has one artist, and Apple's own public record of the song names that Apple
 * artist, the same title, and the artist's name. What the player said is never saved on its
 * word. The name is a second check here, never what joins the two.
 *
 * @param recording - Who made the recording, from its ISRC.
 * @param isrc - The ISRC, for the saved reasoning.
 * @param apple - What the player said of the song on Apple Music.
 * @param apple.song - Its Apple Music song ID.
 * @param apple.artist - Its Apple Music artist ID.
 * @param apple.storefront - The listener's storefront.
 * @returns Whether a link was saved.
 */
export async function saveAppleLink(
  recording: Recording,
  isrc: string,
  apple: { song: string; artist: string; storefront: string },
): Promise<boolean> {
  const [artist] = recording.artists;
  if (!artist || recording.artists.length !== 1) return false;
  const owner = await appleSongOwner(apple.song, apple.storefront);
  if (
    !owner ||
    owner.artistId !== apple.artist ||
    songTitleSaid(owner.title) !== songTitleSaid(recording.title) ||
    said(owner.artistName) !== said(artist.name)
  )
    return false;
  try {
    const saved = await resolveArtistMapping({
      artistId: artist.id,
      platform: "apple_music",
      platformId: apple.artist,
      confidence: "medium",
      source: "recording",
      reasoning: `ISRC ${isrc} is this artist's on ${recording.via} and Apple Music artist ${apple.artist}'s on Apple Music`,
    });
    return saved.created || saved.updated;
  } catch (e) {
    // Another artist already holds the ID, or this artist another: a person decides those.
    console.warn("[saveAppleLink] not saved:", e);
    return false;
  }
}
