import { z } from "zod";
import { MAX_STORY_REJECTIONS } from "@/lib/stories/generate/const";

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

/** A model's assessment, kept separately from the observed failure of a check. */
export const storySupportIssueSchema = z.object({
  field: z.enum(["headline", "body", "both"]),
  category: z.enum([
    "identity",
    "date_or_number",
    "attribution",
    "causation",
    "motive",
    "opinion",
    "contradiction",
    "missing_evidence",
    "uncertain",
  ]),
});

/** Internal job metadata. Never add model text, source addresses or free-form errors. */
export const storyDiagnosticsSchema = z.object({
  emptyReason: z.enum(["no_sources", "no_drafts", "missing_artist_name"]).optional(),
  omitted: z.number().int().nonnegative(),
  rejections: z
    .array(
      z.object({
        draftIndex: z.number().int().nonnegative(),
        kind: storyDraftSchema.shape.kind,
        citIndex: storyDraftSchema.shape.citIndex,
        issue: storySupportIssueSchema.optional().catch(undefined),
        reason: z.enum([
          "empty_copy",
          "missing_citation",
          "missing_recommendation",
          "recommendation_not_named",
          "recommendation_overlaps_artist",
          "ineligible_source",
          "unreadable_source",
          "missing_check",
          "unsupported",
          "missing_excerpt",
          "short_excerpt",
          "non_verbatim_excerpt",
          "duplicate_source",
          "not_selected",
          "missing_image",
          "already_saved",
        ]),
      }),
    )
    .max(MAX_STORY_REJECTIONS),
});

/** A `stories_generate` job's state between its two slices. */
export const storiesJobStateSchema = z.object({
  phase: z.literal("check"),
  research: storyResearchSchema,
  drafts: z.array(
    storyDraftSchema.extend({
      draftIndex: z.number().int().nonnegative().optional().catch(undefined),
    }),
  ),
  // An old or malformed diagnostic must never trigger another paid writer call.
  storyDiagnostics: storyDiagnosticsSchema.optional().catch(undefined),
});

/** One Lore source we can cite: numbered, with a web page (an interview answer has none). */
export const citableDocSourceSchema = z.object({
  id: z.number().int(),
  label: z.string().catch(""),
  url: z.string().regex(/^https?:\/\//),
});
