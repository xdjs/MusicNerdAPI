import { z } from "zod";

/** A page a story may cite, numbered as the writer sees it. `text` is empty until read. */
export const storyCitationSchema = z.object({
  index: z.number().int(),
  url: z.string(),
  title: z.string(),
  text: z.string(),
  image: z.string().nullable(),
});

/** One story as the writer returns it, before any check. Also the writer's output schema. */
export const storyDraftSchema = z.object({
  kind: z.enum(["artist", "track", "album", "discovery"]),
  headline: z.string(),
  text: z.string(),
  citIndex: z.number().int(),
  recommendedArtist: z.string().nullable(),
});

/** A track and/or album the stories are about; neither is the artist. */
export const storyTargetStateSchema = z.object({
  track: z.string().nullable(),
  album: z.string().nullable(),
});

/** What the writer works from. */
export const storyResearchSchema = z.object({
  artistName: z.string(),
  /** The track or album the stories are about; absent for the artist's stories. */
  target: storyTargetStateSchema.optional(),
  /** The artist's Lore, with its [n] citation markers; empty when there is none. */
  lore: z.string(),
  citations: z.array(storyCitationSchema),
});

/** A `stories_generate` job's state between its two slices. */
export const storiesJobStateSchema = z.object({
  phase: z.literal("check"),
  research: storyResearchSchema,
  drafts: z.array(storyDraftSchema),
});

/** One Lore source we can cite: numbered, with a web page (an interview answer has none). */
export const citableDocSourceSchema = z.object({
  id: z.number().int(),
  label: z.string().catch(""),
  url: z.string().regex(/^https?:\/\//),
});
