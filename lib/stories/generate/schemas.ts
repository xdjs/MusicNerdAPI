import { storyCreditsSchema } from "@/lib/stories/storyCreditsSchema";
import { z } from "zod";
import { storyDiagnosticsSchema } from "./diagnosticSchemas";
export { storyDiagnosticsSchema, storySupportIssueSchema } from "./diagnosticSchemas";

/** The saved Instagram post a caption passage was cut from, as it was when read: the post, the
 * handle it was eligible under, its date and the SHA-256 of the exact caption. */
export const instagramOriginSchema = z.object({
  postId: z.string().min(1),
  handle: z.string().regex(/^[a-z0-9._]{1,30}$/),
  postedAt: z.iso.datetime(),
  revision: z.string().length(64),
});

/** Private link to the exact section of a source used for the artist story. */
export const passageOriginSchema = z.object({
  start: z.number().int().nonnegative(),
  end: z.number().int().positive(),
  digest: z.string().length(64),
  locator: z.string().optional(),
  vault: z.object({ sourceId: z.uuid(), revision: z.string() }).optional(),
  instagram: instagramOriginSchema.optional(),
});

/** A page a story may cite, numbered as the writer sees it. `text` is empty until read. */
export const storyCitationSchema = z.object({
  index: z.number().int(),
  url: z.string(),
  title: z.string(),
  text: z.string(),
  image: z.string().nullable(),
  origin: passageOriginSchema.optional(),
  focus: z.enum(["artist", "discovery"]).optional(),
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
  passageCount: z.number().int().nonnegative().optional(),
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
  /** Receipts of stories saved before the check, by story ID; `saveStories` adds its own. */
  storyEvidence: z.record(z.string(), z.string()).optional().catch(undefined),
  /** The other artists credited on the song whose play queued the job (`jobCreditsOf`). */
  credits: storyCreditsSchema.optional().catch(undefined),
});

/** One Lore source we can cite: numbered, with a web page (an interview answer has none). */
export const citableDocSourceSchema = z.object({
  id: z.number().int(),
  label: z.string().catch(""),
  url: z.string().regex(/^https?:\/\//),
});
