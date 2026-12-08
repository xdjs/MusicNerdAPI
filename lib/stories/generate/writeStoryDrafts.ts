import { z } from "zod";
import { generateObject } from "@/lib/ai/generateObject";
import { MODEL_STORIES, STORIES_MODEL_TIMEOUT_MS } from "@/lib/stories/generate/const";
import { buildStoriesPrompt } from "@/lib/stories/generate/buildStoriesPrompt";
import type { StoryDraft, StoryResearch } from "@/lib/stories/generate/types";

const draftsSchema = z.object({
  stories: z.array(
    z.object({
      kind: z.enum(["artist", "discovery"]),
      headline: z.string(),
      text: z.string(),
      citIndex: z.number().int(),
      recommendedArtist: z.string().nullable(),
    }),
  ),
});

/**
 * One writer call for the whole set, with a typed reply (MNTV parsed free text and never asked
 * for the recommended artist, so its "Open artist" button depended on luck). MNTV's 0.9.
 *
 * @param research - What the writer works from.
 * @returns The drafts, unchecked.
 */
export async function writeStoryDrafts(research: StoryResearch): Promise<StoryDraft[]> {
  if (!research.citations.length) return [];
  const { output } = await generateObject({
    model: MODEL_STORIES,
    schema: draftsSchema,
    prompt: buildStoriesPrompt(research),
    temperature: 0.9,
    abortSignal: AbortSignal.timeout(STORIES_MODEL_TIMEOUT_MS),
    maxRetries: 1,
  });
  return output.stories;
}
