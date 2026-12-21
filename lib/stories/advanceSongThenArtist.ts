import { queueStoriesGenerate } from "@/lib/stories/queueStoriesGenerate";
import { readSongThenArtist } from "@/lib/stories/readSongThenArtist";
import { songThenArtistState } from "@/lib/stories/songThenArtistState";
import { storyResearchLimitReached } from "@/lib/stories/storyResearchLimitReached";
import type { SongThenArtist, StoryTarget } from "@/lib/stories/types";

/**
 * A "song, then the artist" request, moved on by one step: reads where it stands and, when
 * nothing is running for the artist, starts what is still owed, the song before the artist.
 * An artist has one live job, so the two run one after the other and each call that finds
 * the last job finished starts the next; nothing here would change if both could run at
 * once. The artist's job carries the song's other artists, so a story that names one is
 * linked to both after its save.
 *
 * @param artistId - The artist, already checked to exist.
 * @param target - The confirmed song and its album; no track when the song was not confirmed.
 * @param may - `song`: whether this caller confirmed the song and may start its research.
 *   `credits`: reads the artists credited on the song, only when the artist's job is queued.
 * @returns Where the request stands now; null when research is owed, today's allowance is
 *   used up and there are no stories to return instead.
 */
export async function advanceSongThenArtist(
  artistId: string,
  target: StoryTarget,
  may: { song: boolean; credits: () => Promise<string[]> },
): Promise<SongThenArtist | null> {
  const current = await readSongThenArtist(artistId, target);
  if (current.state === "researching") return current;
  const { song, artist } = current.parts;
  const next =
    may.song && target.track && song.state === "not_started"
      ? "song"
      : artist.state === "not_started" && "artist";
  if (!next) return current;
  if (await storyResearchLimitReached()) return current.state === "ready" ? current : null;
  const job =
    next === "song"
      ? // A song's stories belong to the song alone: no album rides along into its research.
        await queueStoriesGenerate(artistId, { track: target.track, album: null }, [], true)
      : await queueStoriesGenerate(artistId, undefined, await may.credits());
  console.info("[stories] request", { artistId, next, ...job });
  const parts = {
    song,
    artist: artist.state === "not_started" ? ({ state: "waiting" } as const) : artist,
    [next]: { state: "researching", jobId: job.jobId },
  };
  // The read came before the job: it is running now.
  return { ...current, generating: true, parts, state: songThenArtistState(parts) };
}
