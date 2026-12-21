import { z } from "zod";
import { storyTargetSchema } from "@/lib/stories/storyTargetSchema";
import type { StoryTarget } from "@/lib/stories/types";

/** `song` is the Spotify track being played; the API reads who is credited on it itself. */
const bodySchema = storyTargetSchema
  .extend({
    song: z
      .string()
      .regex(/^[A-Za-z0-9]{22}$/)
      .optional(),
    /** With `track`: research the track as a song, through the artist pipeline. */
    about: z.literal("song").optional(),
  })
  .strict();

/**
 * The optional `{ track, album, song, about }` body of a stories generate request. No body is
 * the artist's stories. `song` is the Spotify track ID of the song being played. `about:
 * "song"` with a `track` asks for stories about that song.
 *
 * @param request - The request.
 * @returns The target and the song, or null when the body isn't JSON or doesn't fit.
 */
export async function readStoryTargetBody(
  request: Request,
): Promise<(StoryTarget & { song: string | null; aboutSong: boolean }) | null> {
  const text = await request.text();
  if (!text.trim()) return { track: null, album: null, song: null, aboutSong: false };
  try {
    const parsed = bodySchema.safeParse(JSON.parse(text));
    if (!parsed.success) return null;
    const { about, song, ...target } = parsed.data;
    // "song" needs the song it is about: its title, and its Spotify track to check that against.
    if (about && (!target.track || !song)) return null;
    return { ...target, song: song ?? null, aboutSong: !!about };
  } catch {
    return null;
  }
}
