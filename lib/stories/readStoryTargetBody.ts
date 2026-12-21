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
  })
  .strict();

/**
 * The optional `{ track, album, song }` body of a stories generate request. No body is the
 * artist's stories. `song` is the Spotify track ID of the song being played.
 *
 * @param request - The request.
 * @returns The target and the song, or null when the body isn't JSON or doesn't fit.
 */
export async function readStoryTargetBody(
  request: Request,
): Promise<(StoryTarget & { song: string | null }) | null> {
  const text = await request.text();
  if (!text.trim()) return { track: null, album: null, song: null };
  try {
    const parsed = bodySchema.safeParse(JSON.parse(text));
    return parsed.success ? { ...parsed.data, song: parsed.data.song ?? null } : null;
  } catch {
    return null;
  }
}
