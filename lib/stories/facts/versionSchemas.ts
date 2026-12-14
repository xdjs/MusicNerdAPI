import { z } from "zod";

import { id, credit, packet } from "./packetSchemas";

export const auditSchema = z.strictObject({
  cohort: z.string().min(1).max(180),
  trials: z.int().positive().max(10000000),
  failures: z.int().nonnegative(),
});
export const factSchema = z
  .object({
    id,
    versionId: id,
    artistId: id,
    recordingId: id.nullable(),
    releaseId: id.nullable(),
    subjects: z.array(id).max(32),
    revision: z.int().positive(),
    validUntil: z.iso.datetime(),
    packet,
    scopeActive: z.boolean(),
    subjectTitle: z.string().trim().min(1).max(500).nullable(),
    artistName: z.string().trim().min(1).max(1000),
    eventCount: z.int().nonnegative(),
    decision: z.enum(["dispute", "withdraw", "approve"]).nullable(),
    decisionVersion: id.nullable(),
    lastReport: z.string().max(500).nullable(),
    audit: z.unknown(),
    activeCredit: credit.nullable().catch(null),
  })
  .refine(
    f =>
      !(f.recordingId && f.releaseId) &&
      !f.decision === !f.decisionVersion &&
      (!f.decision || f.eventCount > 0),
  );
export type FactPacket = z.infer<typeof packet>;
export type FactRow = z.infer<typeof factSchema>;
