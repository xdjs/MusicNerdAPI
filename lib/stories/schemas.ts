import { z } from "zod";

/** Public editorial rows only. An action with no source belongs outside the factual lists. */
export const groupedRowSchema = z.object({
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
});
