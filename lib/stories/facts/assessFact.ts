import { factConfidence } from "./factConfidence";
import { factSchema, type FactRow } from "./schemas";

import { verifiedFactEditions } from "./verifiedFactEditions";
import { verifiedFactCredit } from "./verifiedFactCredit";
function decision(f: FactRow, available: boolean, automatic: boolean) {
  const here = f.decisionVersion === f.versionId;
  if (here && f.decision === "dispute") return { state: "disputed", reason: "dispute" };
  if (here && f.decision === "withdraw") return { state: "withdrawn", reason: "withdrawal" };
  if (!available) return { state: "blocked", reason: "unavailable" };
  const { gate } = f.packet;
  if (!gate.supported || !gate.uncontested) return { state: "blocked", reason: "evidence" };
  if (here && f.decision === "approve") return { state: "live", reason: "approved" };
  if (f.decision === "dispute" || f.decision === "withdraw")
    return { state: "pending", reason: "prior_hold" };
  return automatic
    ? { state: "live", reason: "automatic" }
    : { state: "pending", reason: "needs_review" };
}

/** Same decision for the private inbox and public playback, separate projections. */
export function assessFact(value: unknown, current?: unknown) {
  const parsed = factSchema.safeParse(value);
  if (!parsed.success) return null;
  const f = parsed.data;
  const { id, versionId, artistId, recordingId, releaseId, eventCount, packet } = f;
  const { gate } = packet;
  const valid =
    gate.identity &&
    gate.scope &&
    gate.rights &&
    f.scopeActive &&
    Date.parse(f.validUntil) > Date.now();
  const { edition, companion } = valid
    ? verifiedFactEditions(f, current)
    : { edition: null, companion: null };
  const credit = valid ? verifiedFactCredit(f, current) : null;
  const { basis, confidenceFloorBps, automatic } = factConfidence(packet, f.audit);
  const { state, reason } = decision(f, !!(edition || credit), automatic);
  const available = !!(edition || credit);
  const review = {
    artistName: available ? f.artistName : null,
    subjectTitle: available ? f.subjectTitle : null,
    sourceTitle: edition?.card.source.title ?? (credit ? new URL(credit.sourceUrl).hostname : null),
    excerpt: edition?.card.source.citation.excerpt ?? null,
    attribution:
      edition?.card.source.attribution ??
      (credit && packet.type === "credit"
        ? packet.evidence.type === "vault"
          ? "page"
          : "placement"
        : null),
    validUntil: f.validUntil,
    compact: companion ? { headline: companion.card.headline, text: companion.card.text } : null,
    format: packet.type === "credit" ? "credit" : packet.format,
    id,
    versionId,
    artistId,
    recordingId,
    releaseId,
    eventCount,
    kind: packet.type === "credit" ? "credit" : packet.draft.kind,
    state,
    reason,
    basis,
    confidenceFloorBps,
    headline: edition?.card.headline ?? credit?.roleAsPrinted ?? null,
    text: edition?.card.text ?? credit?.creditedAs ?? null,
    sourceUrl: edition?.card.source.url ?? credit?.sourceUrl ?? null,
  };
  return {
    review,
    edition: state === "live" ? edition : null,
    companion: state === "live" ? companion : null,
    credit: state === "live" ? credit : null,
  };
}
