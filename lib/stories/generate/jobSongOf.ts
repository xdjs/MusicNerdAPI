import { z } from "zod";

const songStateSchema = z.object({ about: z.literal("song") });

/**
 * Whether a `stories_generate` job was queued to research its track as a song
 * (`queueStoriesGenerate`): song stories through the artist pipeline, not the three-story
 * packet a track request gets otherwise.
 *
 * @param state - The job's state.
 * @returns True for a song job.
 */
export function jobSongOf(state: unknown): boolean {
  return songStateSchema.safeParse(state).success;
}
