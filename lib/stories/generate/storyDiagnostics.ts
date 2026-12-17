import { MAX_STORY_REJECTIONS } from "@/lib/stories/generate/const";
import { storySupportIssueSchema } from "@/lib/stories/generate/schemas";
import type {
  NewStory,
  RejectStory,
  StoriesJobState,
  StoryDiagnostics,
  StoryDraft,
} from "@/lib/stories/generate/types";

/**
 * Trace a story through both slices by its zero-based writer index, even after filtering
 * or reordering. Only report is saved. The draft and image associations stay in memory.
 *
 * @param drafts - The writer's list or the surviving drafts from a checkpoint.
 * @param previous - Validated reasons recorded by the first slice, if available.
 * @returns A bounded report and hooks for the existing rejection branches.
 */
export function storyDiagnostics(drafts: StoriesJobState["drafts"], previous?: StoryDiagnostics) {
  const report: StoryDiagnostics = {
    omitted: 0,
    ...previous,
    rejections: [...(previous?.rejections ?? [])],
  };
  const positions = new Map(drafts.map((d, i) => [d, d.draftIndex ?? i]));
  const origins = new Map<NewStory, StoryDraft>();
  const reject: RejectStory = (draft, reason, issue) => {
    const draftIndex = positions.get(draft);
    if (draftIndex === undefined) return;
    if (report.rejections.length >= MAX_STORY_REJECTIONS) {
      report.omitted++;
      return;
    }
    const { kind, citIndex } = draft;
    const detail = reason === "unsupported" && storySupportIssueSchema.safeParse(issue);
    report.rejections.push({
      draftIndex,
      kind,
      citIndex,
      reason,
      ...(detail && detail.success ? { issue: detail.data } : {}),
    });
  };
  return {
    report,
    reject,
    photo(draft: StoryDraft, story: NewStory | null) {
      if (story) origins.set(story, draft);
      else reject(draft, "missing_image");
    },
    sourceChanged(story: NewStory) {
      const draft = origins.get(story);
      if (draft) reject(draft, "source_changed");
    },
    alreadySaved(story: NewStory) {
      const draft = origins.get(story);
      if (draft) reject(draft, "already_saved");
    },
  };
}
