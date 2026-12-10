import type { z } from "zod";
import type {
  storiesJobStateSchema,
  storyCitationSchema,
  storyDraftSchema,
  storyResearchSchema,
} from "@/lib/stories/generate/schemas";

export type StoryCitation = z.infer<typeof storyCitationSchema>;
export type StoryDraft = z.infer<typeof storyDraftSchema>;
export type StoryResearch = z.infer<typeof storyResearchSchema>;
export type StoriesJobState = z.infer<typeof storiesJobStateSchema>;

/** A story ready to save, in `artist_stories` column order (position comes from the list). */
export interface NewStory {
  kind: "artist" | "discovery" | "support";
  headline: string;
  text: string;
  sourceUrl: string | null;
  sourceTitle: string | null;
  imageUrl: string | null;
  ctaLabel: string | null;
  ctaUrl: string | null;
}

/** A story the artist already has: the page it cites and its button link. */
export interface KnownStory {
  source_url: string | null;
  cta_url: string | null;
}
