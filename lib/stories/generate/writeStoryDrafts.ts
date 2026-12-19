import { writeArtistBatch } from "./writeArtistBatch";
import { z } from "zod";
import { generateStoryObject } from "./generateStoryObject";
import { MODEL_STORIES, STORIES_MODEL_TIMEOUT_MS } from "@/lib/stories/generate/const";
import { buildStoriesPrompt } from "@/lib/stories/generate/buildStoriesPrompt";
import { storyDraftSchema } from "@/lib/stories/generate/schemas";
import type { StoryCitation, StoryDraft, StoryResearch } from "@/lib/stories/generate/types";

const draftsSchema = z.object({ stories: z.array(storyDraftSchema) });

/**
 * Artist jobs isolate each passage. For a song or album use one call for the whole generation, with a typed reply (MNTV parsed free text and never asked
 * for the recommended artist, so its "Open artist" button depended on luck). MNTV's 0.9.
 *
 * @param research - What the writer works from.
 * @param deadline - Current slice end. The artist writer shares remaining time across batches.
 * @param onDraft - Gets each artist draft as its writer returns.
 * @returns The drafts, unchecked.
 */
export async function writeStoryDrafts(
  research: StoryResearch,
  deadline?: number,
  onDraft?: (draft: StoryDraft, page: StoryCitation) => void,
): Promise<StoryDraft[]> {
  if (!research.citations.length) return [];
  if (research.passageCount !== undefined) return writeArtistBatch(research, deadline, onDraft);
  const { output } = await generateStoryObject("write", {
    model: MODEL_STORIES,
    schema: draftsSchema,
    prompt: buildStoriesPrompt(research),
    temperature: 0.9,
    abortSignal: AbortSignal.timeout(STORIES_MODEL_TIMEOUT_MS),
    maxRetries: 1,
  });
  return output.stories;
}
