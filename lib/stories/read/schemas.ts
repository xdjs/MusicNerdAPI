import { serviceTrack, trackLookupSchema } from "./serviceSchemas";
import { z } from "zod";
import { storyTargetSchema } from "../storyTargetSchema";
import { uuid, format, kind } from "../playback/requestSchemas";

const boolean = z.enum(["true", "false"]).transform(v => v === "true");
const distinct = (values: string[]) => values.length === new Set(values).size;
const csv = z.string().transform(v => v.split(","));
const title = (value: string | null) => !value?.includes("\0");
const storyKind = kind.or(z.literal("support"));
export const readQuerySchema = z
  .strictObject({
    ...storyTargetSchema.shape,
    ...serviceTrack.shape,
    groupBy: z.literal("scope").optional(),
    recordingId: uuid.optional(),
    releaseId: uuid.optional(),
    kinds: csv.pipe(z.array(storyKind).min(1).max(5).refine(distinct)).optional(),
    discovery: z.enum(["direct", "artist"]).optional(),
    fallback: z.enum(["artist", "none"]).optional(),
    format: format.default("standard"),
    limit: z
      .string()
      .regex(/^[1-9]$/)
      .transform(Number)
      .optional(),
    requireImage: boolean.default(false),
    includeCredit: boolean.default(false),
    seen: csv.pipe(z.array(uuid).max(50).refine(distinct)).default([]),
  })
  .refine(q => title(q.track) && title(q.album))
  .refine(
    q => [q.recordingId, q.appleTrack, q.deezerTrack, q.spotifyTrack].filter(Boolean).length <= 1,
  )
  .refine(q => !q.releaseId || q.recordingId)
  .refine(q => !q.groupBy || (q.fallback !== "artist" && !q.kinds?.includes("support")))
  .transform(({ appleTrack, deezerTrack, spotifyTrack, ...q }) => {
    const provider =
      appleTrack || deezerTrack || spotifyTrack
        ? trackLookupSchema.parse({ appleTrack, deezerTrack, spotifyTrack }).track
        : undefined;
    const recording = !!(q.recordingId || provider);
    const kinds = q.groupBy
      ? (["track", "album", "artist", "discovery"] as const)
      : (["track", "artist", "discovery"] as const);
    return {
      ...q,
      provider,
      recording,
      discovery:
        q.discovery ?? (recording && !q.groupBy ? ("direct" as const) : ("artist" as const)),
      ...(recording
        ? {
            kinds: q.kinds ?? [...kinds],
            fallback: q.fallback ?? ("none" as const),
            limit: q.limit ?? 3,
          }
        : {}),
    };
  })
  .refine(q => !q.recording || (!q.track && !q.album))
  .refine(q => q.recording || q.discovery !== "direct")
  .refine(q => !q.includeCredit || (q.recording && q.kinds?.includes("track")));
export type ReadQuery = z.infer<typeof readQuerySchema>;
export const titleBindingSchema = z.object({
  recordingId: uuid.nullable(),
  releaseId: uuid.nullable(),
});
export const mismatchSchema = z.object({ conflict: z.boolean() });
const date = z
  .union([z.string().min(1), z.date()])
  .transform(v => (v instanceof Date ? v.toISOString() : v));
export const installedSchema = z.object({ installed: z.literal(0).or(z.literal(9)) });
export const savedRowSchema = z.object({
  id: z.string(),
  track_key: z.string().nullable().optional(),
  album_key: z.string().nullable().optional(),
  kind: storyKind,
  headline: z.string(),
  text: z.string(),
  source_url: z.string().nullable(),
  source_title: z.string().nullable(),
  image_url: z.string().nullable(),
  cta_label: z.string().nullable(),
  cta_url: z.string().nullable(),
  created_at: date,
});
export const bindingSchema = z.object({
  id: uuid,
  url: z.string(),
  body: z.string(),
  origin: z.enum(["edition", "fact"]),
  createdAt: date,
});
export type Binding = z.infer<typeof bindingSchema>;
