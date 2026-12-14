import { z } from "zod";

import { id, packet } from "./packetSchemas";

export const authoritySchema = z
  .array(z.object({ admin: z.boolean(), owner: z.boolean() }))
  .length(1);
export const receiptSchema = z.object({ eventCount: z.int().positive() });
export const filtersSchema = z.strictObject({
  artistId: id.optional(),
  before: id.optional(),
  view: z.enum(["all", "flagged", "pending"]).default("all"),
  limit: z
    .string()
    .regex(/^(?:[1-9]|[1-4][0-9]|50)$/)
    .transform(Number)
    .default(20),
});
export const reviewInputSchema = z
  .strictObject({
    artistId: id,
    versionId: id,
    eventCount: z.int().min(0).max(2147483646),
    action: z.enum(["confirm", "dispute", "approve", "withdraw"]),
    note: z
      .string()
      .trim()
      .min(1)
      .max(500)
      .refine(s => !s.includes("\0"))
      .optional(),
  })
  .refine(i => i.action === "confirm" || i.note);
export type ReviewInput = z.infer<typeof reviewInputSchema>;
export type ReviewFilters = z.infer<typeof filtersSchema>;
export const stageSchema = z
  .strictObject({
    factId: id,
    versionId: id,
    previousRevision: z.int().min(0).max(2147483646),
    artistId: id,
    subjects: z.array(id).max(32),
    recordingId: id.nullable(),
    releaseId: id.nullable(),
    packet,
    validUntil: z.iso.datetime(),
  })
  .refine(r => {
    if (new Set(r.subjects).size !== r.subjects.length || r.subjects.includes(r.artistId))
      return false;
    if (r.packet.type === "story") {
      const d = r.packet.draft;
      return (
        d.artistId === r.artistId && d.recordingId === r.recordingId && d.releaseId === r.releaseId
      );
    }
    const e = r.packet.entry;
    return (
      e.recordingId === r.recordingId &&
      !r.releaseId &&
      (!e.linkedArtistId ||
        e.linkedArtistId === r.artistId ||
        r.subjects.includes(e.linkedArtistId))
    );
  });
