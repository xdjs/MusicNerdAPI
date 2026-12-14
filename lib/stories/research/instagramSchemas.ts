import { connectedResearchHandle } from "@/lib/questionResearch/connectedResearchHandle";
import { z } from "zod";
import { id } from "./targetSchemas";

const handle = z.string().regex(/^@?[A-Za-z0-9_.]{1,30}$/);
const instagramId = z.string().regex(/^[1-9][0-9]{0,39}$/);
export const instagramAccountSchema = z.object({
  artistId: id,
  accountId: instagramId,
  handle: handle.refine(h => !!connectedResearchHandle(h, "instagram")),
});
export const instagramProfileSchema = z.object({
  username: handle,
  id: instagramId,
  private: z.literal(false),
  error: z.undefined().optional(),
  latestPosts: z.array(z.unknown()).max(50),
});
const absentOrFalse = z.literal(false).optional();
export const instagramPostSchema = z.object({
  id: instagramId,
  shortCode: z.string().regex(/^[A-Za-z0-9_-]{1,40}$/),
  ownerId: instagramId,
  ownerUsername: handle,
  url: z
    .string()
    .regex(/^https:\/\/(?:www\.)?instagram\.com\/(?:p|reel|tv)\/[A-Za-z0-9_-]{1,40}\/$/),
  caption: z.string().trim().min(1).max(10000),
  timestamp: z.iso.datetime({ offset: true }),
  locationName: z.string().trim().min(1).max(220).nullish().catch(null),
  locationId: z
    .union([instagramId, z.number().int().positive().transform(String)])
    .nullish()
    .catch(null),
  isPinned: z.boolean().optional(),
  isRepost: absentOrFalse,
  isPrivate: absentOrFalse,
  private: absentOrFalse,
  isRetweet: absentOrFalse,
  coauthorProducers: z.array(z.unknown()).max(50).optional(),
  error: z.undefined().optional(),
});
