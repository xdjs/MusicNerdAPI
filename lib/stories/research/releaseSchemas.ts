import { isPlaybackUrl } from "../playback/isPlaybackUrl";
import { z } from "zod";
import { id, title } from "./targetSchemas";

const pageUrl = z.string().max(2048).refine(isPlaybackUrl);
export const releaseApprovalSchema = z.strictObject({
  artistId: id,
  recordingId: id,
  releaseId: id,
  verifiedAlbum: pageUrl,
  durationMs: z.number().int().min(1000),
  reviewedAt: z.iso.datetime(),
  validUntil: z.iso.datetime(),
});
export const releaseResponseSchema = z.object({
  status: z.literal(200),
  resolvedUrl: pageUrl,
  html: z.string().min(1).max(1000000),
});
const storeArtist = z.object({ "@type": z.literal("MusicGroup"), "@id": title, name: title });
const recording = z.object({
  "@type": z.literal("MusicRecording"),
  "@id": title,
  name: title,
  duration: z.string().max(20),
});
export const releaseListSchema = z.object({
  "@context": z.literal("https://schema.org"),
  "@type": z.literal("MusicAlbum"),
  "@id": title,
  name: title,
  byArtist: storeArtist,
  track: z.object({
    "@type": z.literal("ItemList"),
    numberOfItems: z.number().int().positive(),
    itemListElement: z
      .array(
        z.object({
          "@type": z.literal("ListItem"),
          position: z.number().int().positive(),
          item: recording,
        }),
      )
      .min(1)
      .max(100),
  }),
});
export const releaseRecordingSchema = recording.extend({
  "@context": z.literal("https://schema.org"),
  byArtist: storeArtist,
  inAlbum: z.object({
    "@type": z.literal("MusicAlbum"),
    name: title,
    albumRelease: z
      .array(
        z.object({
          "@type": z.union([
            z.literal("MusicRelease"),
            z.tuple([z.literal("MusicRelease"), z.literal("Product")]),
          ]),
          "@id": title,
        }),
      )
      .min(1)
      .max(30),
  }),
  creditText: z.string().max(3000).optional(),
  description: z.string().optional(),
});
