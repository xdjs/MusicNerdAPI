import { generateObject } from "@/lib/ai/generateObject";
import { MODEL_STORIES, STORIES_MODEL_TIMEOUT_MS } from "../generate/const";
import { storyDraftSchema } from "../generate/schemas";
import type { StoryDraft } from "../generate/types";
import { buildPlaybackPrompt } from "./buildPlaybackPrompt";
import { briefSchema, draftBatchSchema, rawBatchSchema } from "./schemas";

/** Explicit worker step only after reservation. Public playback never calls this function. */
export async function writePlaybackDrafts(value: unknown): Promise<StoryDraft[]> {
  const parsed = briefSchema.safeParse(value);
  if (!parsed.success) throw new Error("Invalid research brief");
  const brief = parsed.data;
  const feasible = brief.missing.some(k =>
    brief.evidence.some(e => {
      if (k === "track" || (k === "discovery" && brief.discovery === "direct"))
        return e.lead === "recording" && brief.target.recording;
      if (k === "album") return e.lead === "release" && brief.target.release;
      return true;
    }),
  );
  if (!feasible) return [];
  const { output } = await generateObject({
    model: MODEL_STORIES,
    schema: draftBatchSchema,
    ...buildPlaybackPrompt(brief),
    temperature: 0.35,
    abortSignal: AbortSignal.timeout(STORIES_MODEL_TIMEOUT_MS),
    maxRetries: 0,
  });
  const batch = rawBatchSchema.safeParse(output);
  if (!batch.success) throw new Error("Invalid writer result");
  return batch.data.stories.flatMap(v => {
    const draft = storyDraftSchema.safeParse(v);
    return draft.success ? [draft.data] : [];
  });
}
