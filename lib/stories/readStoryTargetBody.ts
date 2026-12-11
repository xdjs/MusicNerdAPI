import { storyTargetSchema } from "@/lib/stories/storyTargetSchema";
import type { StoryTarget } from "@/lib/stories/types";

/**
 * The optional `{ track, album }` body of a stories generate request. No body is the artist's stories.
 *
 * @param request - The request.
 * @returns The target, or null when the body isn't JSON or doesn't fit.
 */
export async function readStoryTargetBody(request: Request): Promise<StoryTarget | null> {
  const text = await request.text();
  if (!text.trim()) return { track: null, album: null };
  try {
    const parsed = storyTargetSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
