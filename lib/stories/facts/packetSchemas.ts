import { z } from "zod";
import { candidateSchema } from "../research/schemas";
import { isPlaybackUrl } from "../playback/isPlaybackUrl";

export const id = z.uuid().toLowerCase();
export const cursorSchema = z.object({ id });
const label = z
  .string()
  .min(1)
  .max(200)
  .refine(v => v.trim() === v && !/[\p{Cc}\p{Cf}<>]/u.test(v));
// These are independent, server-owned attestations. They never come from a listener or a writer.
const gate = z.strictObject({
  identity: z.boolean(),
  scope: z.boolean(),
  rights: z.boolean(),
  supported: z.boolean(),
  uncontested: z.boolean(),
  lowRisk: z.boolean(),
  independent: z.boolean(),
  authority: z.enum(["original", "reporting", "other"]),
});
export const credit = z.strictObject({
  creditId: id,
  recordingId: id,
  linkedArtistId: id.nullable(),
  creditedAs: label,
  roleAsPrinted: label,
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
  ]),
  sourceUrl: z.string().refine(isPlaybackUrl),
  reviewedAt: z.iso.datetime(),
});
const pairedCopy = z.strictObject({
  headline: candidateSchema.shape.headline.refine(s => Array.from(s).length <= 60),
  body: candidateSchema.shape.body.refine(s => Array.from(s).length <= 200),
});
export const packet = z.discriminatedUnion("type", [
  z
    .strictObject({
      type: z.literal("story"),
      gate,
      format: z.enum(["standard", "compact"]),
      draft: candidateSchema,
      compact: pairedCopy.optional(),
      sourceTitle: label,
      pipeline: z.string().regex(/^[a-z0-9.-]{1,60}$/),
      language: z.string().regex(/^[a-z]{2,3}$/),
    })
    .refine(p => !p.compact || p.format === "standard"),
  z.strictObject({
    type: z.literal("credit"),
    gate,
    entry: credit,
    evidence: z.discriminatedUnion("type", [
      z.strictObject({ type: z.literal("placement") }),
      z.strictObject({
        type: z.literal("vault"),
        sourceKind: z.literal("vault"),
        sourceId: id,
        revision: z.string().regex(/^[a-f0-9]{64}$/),
      }),
    ]),
  }),
]);
