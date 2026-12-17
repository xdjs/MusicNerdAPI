import { z } from "zod";
import { MAX_STORY_REJECTIONS } from "./const";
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
  emptyReason: z.enum(["no_sources", "no_leads", "no_drafts", "missing_artist_name"]).optional(),
  omitted: z.number().int().nonnegative(),
  rejections: z
    .array(
      z.object({
        draftIndex: z.number().int().nonnegative(),
        kind: z.enum(["artist", "track", "album", "discovery"]),
        citIndex: z.number().int(),
        issue: storySupportIssueSchema.optional().catch(undefined),
        reason: z.enum([
          "writer_failed",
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
          "duplicate_event",
          "editorial_hold",
          "not_selected",
          "missing_image",
          "source_changed",
          "already_saved",
        ]),
      }),
    )
    .max(MAX_STORY_REJECTIONS),
});
