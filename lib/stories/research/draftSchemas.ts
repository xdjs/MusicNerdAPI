import { isPlaybackSource } from "../playback/isPlaybackSource";
import { storyDraftSchema } from "../generate/schemas";
import { z } from "zod";
import { playbackSourceSchema } from "../playback/schemas";
import {
  id,
  title,
  targetSchema,
  recordingReferenceSchema,
  rankedSourceSchema,
  creditLeadSchema,
  contextLead,
} from "./targetSchemas";

export const briefSchema = z
  .object({
    state: z.literal("research"),
    target: targetSchema,
    references: z.array(recordingReferenceSchema).max(8).optional(),
    credits: z.array(creditLeadSchema).max(128).optional(),
    creditContext: z.array(contextLead).max(6).optional(),
    missing: z
      .array(z.enum(["artist", "track", "album", "discovery"]))
      .min(1)
      .max(4),
    discovery: z.enum(["direct", "artist"]),
    blocked: z.array(z.enum(["artist", "track", "album", "discovery"])).max(4),
    evidence: z.array(rankedSourceSchema).max(8),
  })
  .refine(brief => {
    const ids = brief.target.artists.map(a => a.id);
    const refs = brief.evidence.map(e => e.sourceKind + ":" + e.id);
    return (
      (!brief.credits?.length || !!brief.target.recording) &&
      (!brief.creditContext?.length ||
        brief.creditContext.every(
          c =>
            ids.includes(c.artistId) &&
            brief.credits?.some(
              item => item.creditedAs === c.creditedAs && item.sourceUrl === c.creditUrl,
            ),
        )) &&
      (!brief.references?.length ||
        (!!brief.target.recording &&
          brief.references.every(
            r =>
              brief.target.artists.some(a => a.id === r.artistId && !a.recordingConflict) &&
              isPlaybackSource({ ...r, document: r.preview }),
          ))) &&
      new Set(ids).size === ids.length &&
      new Set(refs).size === refs.length &&
      new Set(brief.evidence.map(e => e.url)).size === brief.evidence.length &&
      new Set(brief.missing).size === brief.missing.length &&
      !brief.blocked.some(kind => brief.missing.includes(kind)) &&
      brief.evidence.every(
        (e, i) =>
          e.index === i + 1 &&
          ids.includes(e.artistId) &&
          (e.lead !== "recording" ||
            !brief.target.artists.some(a => a.id === e.artistId && a.recordingConflict)) &&
          isPlaybackSource({ ...e, document: e.passage }),
      )
    );
  });
export const draftBatchSchema = z.object({ stories: z.array(storyDraftSchema).max(8) });
export const rawBatchSchema = z.object({ stories: z.array(z.unknown()).max(8) });
export const verdictSchema = z.object({
  supported: z.boolean(),
  index: z.number().int().nonnegative(),
  excerpt: z.string().max(480),
});
export const candidateSchema = z
  .strictObject({
    state: z.literal("pending_review"),
    kind: storyDraftSchema.shape.kind,
    artistId: id,
    recordingId: id.nullable(),
    releaseId: id.nullable(),
    headline: title.refine(s => Array.from(s).length <= 120),
    body: title.refine(s => Array.from(s).length <= 400),
    relatedName: z.string().trim().min(1).max(200).nullable(),
    sourceKind: playbackSourceSchema.shape.sourceKind,
    sourceId: id,
    sourceRevision: playbackSourceSchema.shape.revision,
    sourceUrl: z.string().max(2048),
    attribution: playbackSourceSchema.shape.attribution,
    excerpt: z.string().min(40).max(480),
  })
  .refine(
    c =>
      (c.kind === "discovery") === (c.relatedName !== null) &&
      (c.kind === "album") === (c.releaseId !== null) &&
      (c.kind !== "track" || !!c.recordingId) &&
      (!c.recordingId || c.kind === "track" || c.kind === "discovery"),
  );
export const proposalSchema = z.strictObject({
  storyId: id,
  validUntil: z.iso.datetime(),
  candidate: candidateSchema,
});
