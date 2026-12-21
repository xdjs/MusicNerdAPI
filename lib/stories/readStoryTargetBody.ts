import { z } from "zod";
import { ISRC } from "@/lib/recordings/const";
import { storyTargetSchema } from "@/lib/stories/storyTargetSchema";
import type { StoryTarget } from "@/lib/stories/types";

/** `song` is the Spotify track being played, `isrc` the recording's own code; the API reads
 * who is credited on it itself. */
const bodySchema = storyTargetSchema
  .extend({
    song: z
      .string()
      .regex(/^[A-Za-z0-9]{22}$/)
      .optional(),
    isrc: z.string().regex(ISRC).optional(),
    /** With `track`: research the track as a song, through the artist pipeline. */
    about: z.literal("song").optional(),
    /** With a song: when it has nothing more to research, research the artist next. */
    then: z.literal("artist").optional(),
  })
  .strict();

/**
 * The optional `{ track, album, song, isrc, about }` body of a stories generate request. No
 * body is the artist's stories. `song` is the Spotify track ID of the song being played and
 * `isrc` its recording code: either names the song, and a listener on another service has
 * only the code. `about: "song"` with a `track` asks for stories about that song, and
 * `then: "artist"` beside it asks for the artist's once the song has nothing more to give.
 *
 * @param request - The request.
 * @returns The target and the song, or null when the body isn't JSON or doesn't fit.
 */
export async function readStoryTargetBody(request: Request): Promise<
  | (StoryTarget & {
      song: string | null;
      isrc: string | null;
      aboutSong: boolean;
      thenArtist: boolean;
    })
  | null
> {
  const text = await request.text();
  if (!text.trim())
    return {
      track: null,
      album: null,
      song: null,
      isrc: null,
      aboutSong: false,
      thenArtist: false,
    };
  try {
    const parsed = bodySchema.safeParse(JSON.parse(text));
    if (!parsed.success) return null;
    const { about, song, isrc, then, ...target } = parsed.data;
    // "song" needs the song it is about: its title, and its recording to check that against.
    if (about && (!target.track || !(song || isrc))) return null;
    // "then" follows a song: on its own there is nothing for the artist to come after.
    if (then && !about) return null;
    return {
      ...target,
      song: song ?? null,
      isrc: isrc ?? null,
      aboutSong: !!about,
      thenArtist: !!then,
    };
  } catch {
    return null;
  }
}
