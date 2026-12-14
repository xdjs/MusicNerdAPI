import { z } from "zod";

import { uuid, format, kind } from "./requestSchemas";

const proof = z.string().regex(/^[a-f0-9]{64}$/);
const copy = (length: number) =>
  z.string().refine(s => s.trim().length > 0 && Array.from(s).length <= length);
export const editionSchema = z.object({
  storyId: uuid,
  artistId: uuid,
  kind,
  format,
  recordingId: uuid.nullable(),
  releaseId: uuid.nullable(),
  headline: copy(120),
  body: copy(400),
  originalHeadline: z.string(),
  originalBody: z.string(),
  imageUrl: z.string().nullable(),
  ctaLabel: z.string().nullable(),
  ctaUrl: z.string().nullable(),
  sourceKind: z.enum(["vault", "social"]),
  sourceId: uuid,
  sourceTitle: copy(500),
  sourceUrl: z.string(),
  sourceRevision: proof,
  excerpt: copy(480),
  reviewDigest: proof.nullable(),
  displayCleared: z.boolean(),
  withdrawn: z.boolean(),
  validUntil: z.iso.datetime(),
});

export const playbackSourceSchema = z.object({
  id: uuid,
  artistId: uuid,
  sourceKind: z.enum(["vault", "social"]),
  revision: proof,
  url: z.string(),
  document: z.string().min(1),
  attribution: z.enum(["page", "caption", "shared_caption", "video_description"]),
});
