import { isPlaybackUrl } from "../playback/isPlaybackUrl";
import { storyDraftSchema } from "../generate/schemas";
import { z } from "zod";
import { id } from "./targetSchemas";
import { briefSchema } from "./draftSchemas";
import { instagramAccountSchema, instagramPostSchema } from "./instagramSchemas";

const amount = z.number().int().positive();
export const preparationSchema = z.union([
  briefSchema,
  z.strictObject({ state: z.literal("identity"), reason: z.enum(["unresolved", "conflict"]) }),
  z.strictObject({ state: z.literal("covered") }),
]);
export const albumLinksSchema = z.strictObject({
  artistId: id,
  recordingId: id,
  verifiedAlbum: z.string().max(2048).refine(isPlaybackUrl),
  resolvedUrl: z.string().max(2048).refine(isPlaybackUrl),
  links: z.array(z.string().max(2048)).max(25),
});
export const searchCooldownsSchema = z.strictObject({
  exa: z.iso.datetime().optional(),
  tavily_advanced: z.iso.datetime().optional(),
  onExaLimit: z.enum(["wait", "tavily_advanced"]).default("wait"),
});
const policy = z.strictObject({
  searchCooldowns: searchCooldownsSchema.optional(),
  kind: storyDraftSchema.shape.kind,
  focusArtistId: id.optional(),
  remainingMicros: z.number().int().nonnegative(),
  prices: z.strictObject({
    instagram_post: amount.optional(),
    instagram_profile: amount.optional(),
    instagram_history: amount.optional(),
    exa: amount.optional(),
    tavily_advanced: amount.optional(),
  }),
  scopes: z.strictObject({
    instagram: instagramAccountSchema.optional(),
    youtube: z
      .strictObject({
        artistId: id,
        channelId: z.string().regex(/^UC[A-Za-z0-9_-]{22}$/),
        quotaUnits: z.number().int().nonnegative(),
      })
      .optional(),
  }),
  album: albumLinksSchema.optional(),
  permalink: instagramPostSchema.shape.url.optional(),
  targetWindow: z.enum(["recent", "historical", "unknown"]),
  allowHistory: z.boolean().default(false),
  receipts: z
    .array(
      z.strictObject({
        key: z.string().regex(/^[a-f0-9]{64}$/),
        outcome: z.enum(["miss", "pending", "unknown", "review"]),
        until: z.iso.datetime(),
      }),
    )
    .max(128),
});

// Retain both configured prices during an allowed failover so their receipts are checked.
export const researchPolicySchema = policy.refine(
  ({ searchCooldowns: limits, prices }) =>
    !limits ||
    ((!limits.exa || !!prices.exa) &&
      (!limits.tavily_advanced || !!prices.tavily_advanced) &&
      (limits.onExaLimit === "wait" || (!!prices.exa && !!prices.tavily_advanced))),
);
