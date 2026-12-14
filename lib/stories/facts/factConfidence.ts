import { auditSchema, type FactPacket } from "./schemas";

/**
 * A floor for a frozen, independently sampled cohort. With n successes and
 * zero failures the one-sided 95% exact binomial lower bound solves p^n=.05.
 * This never estimates the probability that a particular sentence is true.
 * One observed failure pauses the cohort pending a new audit.
 */
export function factConfidence(packet: FactPacket, sample: unknown) {
  const { gate } = packet;
  if (packet.type === "credit")
    return {
      basis: "exact_credit",
      confidenceFloorBps: null,
      automatic: gate.lowRisk && gate.authority === "original",
    };
  const { draft: d } = packet;
  const scope = d.recordingId ? "recording" : d.releaseId ? "release" : "artist";
  const cohort = [
    "v1",
    packet.pipeline,
    packet.language,
    gate.authority,
    d.attribution,
    d.kind,
    scope,
    packet.compact ? "paired" : packet.format,
  ].join(":");
  const audit = auditSchema.safeParse(sample);
  if (!audit.success || audit.data.cohort !== cohort || audit.data.failures !== 0)
    return { basis: "uncalibrated", confidenceFloorBps: null, automatic: false };
  const floor = Math.floor(10000 * Math.pow(0.05, 1 / audit.data.trials));
  return {
    basis: "validated_sample",
    confidenceFloorBps: floor,
    automatic:
      floor >= 9800 &&
      gate.independent &&
      gate.lowRisk &&
      gate.authority !== "other" &&
      d.attribution !== "shared_caption",
  };
}
