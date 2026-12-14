import { isPlaybackUrl } from "../playback/isPlaybackUrl";
import { z } from "zod";
import { id, title } from "./targetSchemas";
import { verdictSchema } from "./draftSchemas";

export const checksSchema = z.object({ checks: z.array(verdictSchema).max(8) });
export const rawChecksSchema = z.object({ checks: z.array(z.unknown()).max(8) });
export const indexSchema = z.object({ index: z.number().int().nonnegative() });

const channel = z.string().regex(/^UC[A-Za-z0-9_-]{22}$/);
const uploads = z.string().regex(/^UU[A-Za-z0-9_-]{22}$/);
const video = z.string().regex(/^[A-Za-z0-9_-]{11}$/);
export const uploadsBindingSchema = z.strictObject({
  artistId: id,
  channelId: channel,
  playlistId: uploads,
});
export const uploadsListSchema = z.object({
  kind: z.literal("youtube#playlistItemListResponse"),
  error: z.undefined().optional(),
  items: z.array(z.unknown()).max(50),
});
export const uploadItemSchema = z.object({
  kind: z.literal("youtube#playlistItem"),
  status: z.object({ privacyStatus: z.literal("public") }),
  snippet: z.object({
    channelId: channel,
    playlistId: uploads,
    videoOwnerChannelId: channel,
    videoOwnerChannelTitle: title,
    resourceId: z.object({ kind: z.literal("youtube#video"), videoId: video }),
  }),
  contentDetails: z.object({ videoId: video, videoPublishedAt: z.iso.datetime({ offset: true }) }),
});
const videoRef = z.object({ videoId: video }).nullish().catch(null);
export const uploadReferenceSchema = z.object({
  contentDetails: videoRef,
  snippet: z.object({ resourceId: videoRef }).nullish().catch(null),
});

export const homeLinkSchema = z.string().min(1).max(2048);
const homeUrl = homeLinkSchema.refine(
  s => isPlaybackUrl(s) && new URL(s).pathname === "/" && new URL(s).href === s && !s.includes("?"),
);
export const homeBindingSchema = z.strictObject({
  artistId: id,
  name: title,
  verifiedHome: homeUrl,
  appleArtistId: z.string().regex(/^[1-9]\d{0,19}$/),
  gaps: z
    .array(z.enum(["instagram", "youtube", "tiktok"]))
    .min(1)
    .max(3)
    .refine(a => new Set(a).size === a.length),
  otherLinks: z.array(homeLinkSchema).max(50),
});
export const homeHtmlSchema = z.strictObject({
  resolvedUrl: homeUrl,
  html: z.string().min(1).max(1000000),
});
export const homeArtistSchema = z.object({
  "@context": z.literal("https://schema.org"),
  "@type": z.enum(["MusicGroup", "Person"]),
  name: title,
  url: homeUrl,
  sameAs: z.array(z.unknown()).min(1).max(64),
});
