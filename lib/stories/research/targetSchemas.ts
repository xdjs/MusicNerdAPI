import { isPlaybackUrl } from "../playback/isPlaybackUrl";
import { z } from "zod";
import { playbackSourceSchema } from "../playback/schemas";

export const id = z.uuid();
export const title = z
  .string()
  .min(1)
  .max(1000)
  .refine(s => !!s.trim());
export const artist = z.object({ id, name: title, recordingConflict: z.boolean().optional() });
const work = z.object({ id, title });
export const targetSchema = z.object({
  artists: z.array(artist).min(1).max(32),
  recording: work.nullable(),
  release: work.nullable(),
});
export const targetRowsSchema = z
  .array(
    artist.extend({
      recordingConflict: z.boolean(),
      track: title.nullable(),
      album: title.nullable(),
    }),
  )
  .min(1)
  .max(32);
export const sourceRefSchema = z.object({ id });
export const originalWithHeadingSchema = playbackSourceSchema.extend({
  document: z.string().min(1).max(10000),
  heading: z.string().max(1000).nullish(),
});
export const recordingReferenceSchema = originalWithHeadingSchema.omit({ document: true }).extend({
  preview: z.string().min(1).max(320),
  reason: z.enum(["short", "heading", "version", "boundary"]),
});
export const rankedSourceSchema = playbackSourceSchema.omit({ document: true }).extend({
  index: z.number().int().min(1).max(8),
  lead: z.enum(["recording", "release", "artist"]),
  passage: z.string().min(40).max(1600),
});
export const creditLeadSchema = z.object({
  creditedAs: title,
  roleAsPrinted: title.nullish(),
  role: z.enum([
    "featured",
    "writer",
    "composer",
    "lyricist",
    "producer",
    "performer",
    "mixing",
    "mastering",
    "engineer",
    "other",
  ]),
  sourceUrl: z.string().max(2048).refine(isPlaybackUrl),
});
export const firstPlaySpendSchema = z.strictObject({
  spentMicros: z.int().nonnegative().max(30000),
  paidRequests: z.int().nonnegative().max(2),
});
export const contextLead = z.strictObject({
  artistId: id,
  sourceId: id,
  sourceRevision: playbackSourceSchema.shape.revision,
  sourceUrl: z.string().refine(isPlaybackUrl),
  sourceKind: playbackSourceSchema.shape.sourceKind,
  attribution: playbackSourceSchema.shape.attribution,
  creditedAs: title,
  creditUrl: z.string().refine(isPlaybackUrl),
  sourceHeading: originalWithHeadingSchema.shape.heading,
  passage: z.string().min(1).max(850),
});
export type CreditContext = z.infer<typeof contextLead>;
