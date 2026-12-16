import { z } from "zod";

export const uuid = z.uuid().toLowerCase();
export const numeric = z.string().regex(/^[1-9][0-9]{0,19}$/);
export const spotifyId = z.string().regex(/^[a-zA-Z0-9]{22}$/);
const provider = z.discriminatedUnion("provider", [
  z.strictObject({ provider: z.literal("apple"), id: numeric }),
  z.strictObject({ provider: z.literal("deezer"), id: numeric }),
  z.strictObject({ provider: z.literal("spotify"), id: spotifyId }),
]);
const artist = z.union([provider, z.strictObject({ provider: z.literal("musicnerd"), id: uuid })]);
export const format = z.enum(["compact", "standard"]);
export const kind = z.enum(["artist", "album", "track", "discovery"]);
const distinct = (items: string[]) => items.length === new Set(items).size;

export const playbackSchema = z
  .strictObject({
    artist: artist.optional(),
    track: provider.optional(),
    kinds: z.array(kind).min(1).max(4).refine(distinct).optional(),
    discovery: z.enum(["artist", "direct"]).optional(),
    fallback: z.enum(["none", "artist"]).default("none"),
    format: format.default("standard"),
    limit: z.number().int().min(1).max(9).default(3),
    includeCredit: z.boolean().optional(),
    requireImage: z.boolean().default(false),
    seen: z.array(uuid).max(50).refine(distinct).default([]),
  })
  .refine(request => request.artist || request.track)
  .refine(r => !r.includeCredit || (r.track && (!r.kinds || r.kinds.includes("track"))))
  .refine(
    r =>
      r.track ||
      !(
        r.kinds?.some(k => k === "track" || k === "album") ||
        r.discovery === "direct" ||
        r.fallback === "artist"
      ),
  )
  .transform(r => ({
    ...r,
    kinds:
      r.kinds ??
      (r.track ? (["track", "artist", "discovery"] as const) : (["artist", "discovery"] as const)),
    discovery: r.discovery ?? (r.track ? ("direct" as const) : ("artist" as const)),
  }));

export const aliasRowsSchema = z
  .array(
    z.object({
      artistId: uuid,
      confidence: z.string(),
      conflict: z.boolean(),
      recordingOnly: z.boolean().optional(),
    }),
  )
  .max(1);

export const billingSchema = z
  .array(
    z.object({
      artistId: uuid,
      recordingId: uuid,
      releaseId: uuid.nullable(),
      active: z.boolean(),
      position: z.number().int(),
    }),
  )
  .min(1)
  .max(32);
