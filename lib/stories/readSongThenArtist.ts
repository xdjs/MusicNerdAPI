import { latestStoriesJob } from "@/lib/stories/latestStoriesJob";
import { readArtistStories } from "@/lib/stories/readArtistStories";
import { songThenArtistState } from "@/lib/stories/songThenArtistState";
import type { SongThenArtist, StoriesPart, StoryTarget } from "@/lib/stories/types";

const ARTIST = { track: null, album: null };

/**
 * Where a "song, then the artist" request stands. Reads only. The lists are what the stories
 * read returns for the song: its stories, its album's, then the artist's with their
 * discovery stories. Each half has its own state, from its own stories and its own job and
 * cool-off (`latestStoriesJob`). An artist has one live job, so a half with nothing while the
 * live job is about something else is `waiting`.
 *
 * @param artistId - The artist, already checked to exist.
 * @param target - The confirmed song and its album; no track when the song was not confirmed.
 * @returns Both halves, the state over both, and the stories.
 */
export async function readSongThenArtist(
  artistId: string,
  target: StoryTarget,
): Promise<SongThenArtist> {
  // Jobs are read before stories: a job that finishes in between is seen as live with its
  // stories already there, never as done with stories this read missed.
  const songJob = target.track ? await latestStoriesJob(artistId, target) : null;
  const artistJob = await latestStoriesJob(artistId, ARTIST);
  const view = await readArtistStories(artistId, target, "grouped");
  // The artist's half is judged by the artist's own stories: the song's lists can carry a
  // discovery story saved with the song.
  const own = target.track ? await readArtistStories(artistId, ARTIST, "grouped") : view;
  const part = (has: boolean, job: typeof artistJob): StoriesPart => {
    if (has) return { state: "ready" };
    if (!job) return { state: "not_started" };
    if (job.status === "live")
      return job.own ? { state: "researching", jobId: job.id } : { state: "waiting" };
    return { state: job.status === "done" ? "none" : "failed", jobId: job.id };
  };
  const parts = {
    song: target.track
      ? part(view.stories.track.length > 0, songJob)
      : ({ state: "unconfirmed" } as const),
    artist: part(own.stories.artist.length > 0, artistJob),
  };
  return { state: songThenArtistState(parts), parts, ...view };
}
