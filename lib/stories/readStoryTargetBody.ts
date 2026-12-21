import { storyCreditsSchema } from "@/lib/stories/storyCreditsSchema";
import { storyTargetSchema } from "@/lib/stories/storyTargetSchema";
import type { StoryTarget } from "@/lib/stories/types";

const bodySchema = storyTargetSchema.extend({ with: storyCreditsSchema.optional() }).strict();

/**
 * The optional `{ track, album, with }` body of a stories generate request. No body is the
 * artist's stories. `with` names the other artists credited on the song being played.
 *
 * @param request - The request.
 * @returns The target and the other artists, or null when the body isn't JSON or doesn't fit.
 */
export async function readStoryTargetBody(
  request: Request,
): Promise<(StoryTarget & { with: string[] }) | null> {
  const text = await request.text();
  if (!text.trim()) return { track: null, album: null, with: [] };
  try {
    const parsed = bodySchema.safeParse(JSON.parse(text));
    return parsed.success ? { ...parsed.data, with: parsed.data.with ?? [] } : null;
  } catch {
    return null;
  }
}
