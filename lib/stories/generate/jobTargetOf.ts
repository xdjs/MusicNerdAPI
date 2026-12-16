import { z } from "zod";
import { storyTargetStateSchema } from "@/lib/stories/generate/schemas";
import type { StoryTarget } from "@/lib/stories/types";

const queuedStateSchema = z.object({ target: storyTargetStateSchema });

/**
 * The track and album a `stories_generate` job was queued with (`queueStoriesGenerate`).
 *
 * @param state - The job's state.
 * @returns The target; neither for the artist's stories, or a state that doesn't parse.
 */
export function jobTargetOf(state: unknown): StoryTarget {
  const parsed = queuedStateSchema.safeParse(state);
  return parsed.success ? parsed.data.target : { track: null, album: null };
}
