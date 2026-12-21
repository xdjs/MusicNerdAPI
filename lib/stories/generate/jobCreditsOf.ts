import { z } from "zod";
import { storyCreditsSchema } from "@/lib/stories/storyCreditsSchema";

const creditedStateSchema = z.object({ credits: storyCreditsSchema });

/**
 * The other artists a `stories_generate` job was queued with (`queueStoriesGenerate`): the
 * rest of the credit on the song whose play asked for it.
 *
 * @param state - The job's state.
 * @returns Their artist IDs; none for a job queued without them, or a state that doesn't parse.
 */
export function jobCreditsOf(state: unknown): string[] {
  const parsed = creditedStateSchema.safeParse(state);
  return parsed.success ? parsed.data.credits : [];
}
