import { z } from "zod";

/** Public editorial rows only. An action with no source belongs outside the factual lists. */
const factRowSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["artist", "album", "track", "discovery"]),
  headline: z.string().trim().min(1),
  text: z.string().trim().min(1),
  source_url: z
    .string()
    .url()
    .regex(/^https?:\/\//i),
  source_title: z.string().trim().min(1),
  image_url: z.string().nullable(),
  cta_label: z.string().nullable(),
  cta_url: z.string().nullable(),
  created_at: z
    .union([z.string(), z.date()])
    .transform(v => (v instanceof Date ? v.toISOString() : v)),
  track_key: z.string().min(1).nullable(),
  album_key: z.string().min(1).nullable(),
  /** Another artist owns the story; it is linked to this one (`story_artists`). */
  linked: z.boolean().optional().catch(undefined),
});

const supportRowSchema = factRowSchema.extend({
  kind: z.literal("support"),
  source_url: z.null(),
  source_title: z.null(),
  track_key: z.null(),
  album_key: z.null(),
  cta_label: z.string().trim().min(1),
  cta_url: z
    .string()
    .url()
    .regex(/^https?:\/\//i),
});

export const groupedRowSchema = z.union([factRowSchema, supportRowSchema]);

/** What a stories request may ask for after its song. A closed list, so more can be added. */
export const storiesThenSchema = z.enum(["artist"]);
