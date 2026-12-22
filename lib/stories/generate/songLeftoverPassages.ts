import { artistPassages } from "./artistPassages";
import { namesArtist } from "./namesArtist";
import type { ArtistDocument } from "./types";

/**
 * The passages a song's research reads and sets aside: the ones that do not name the song.
 * They are ranked and capped as an artist's passages are, so they can be offered to the
 * artist's own stories.
 *
 * @param artistName - The artist.
 * @param documents - What the song's research read (`songResearchDocuments`).
 * @param track - The song's title.
 * @param used - Passages already told, by their receipt.
 * @returns The passages that do not name the song, strongest first.
 */
export function songLeftoverPassages(
  artistName: string,
  documents: ArtistDocument[],
  track: string,
  used = new Set<string>(),
) {
  return artistPassages(
    artistName,
    documents,
    undefined,
    used,
    (title, text) => !namesArtist(`${title}\n${text}`, track),
  );
}
