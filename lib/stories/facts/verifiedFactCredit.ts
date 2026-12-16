import { isPlaybackSource } from "../playback/isPlaybackSource";
import { playbackSourceSchema } from "../playback/schemas";
import { type FactRow } from "./schemas";

export function verifiedFactCredit(f: FactRow, current: unknown) {
  if (f.packet.type !== "credit" || !f.recordingId || !f.subjectTitle || !f.activeCredit)
    return null;
  const { entry } = f.packet;
  if (
    f.recordingId !== entry.recordingId ||
    JSON.stringify(f.activeCredit) !== JSON.stringify(entry)
  )
    return null;
  if (
    entry.linkedArtistId &&
    entry.linkedArtistId !== f.artistId &&
    !f.subjects.includes(entry.linkedArtistId)
  )
    return null;
  // Never add an alias, a story or a normalized billing role to a literal credit.
  const { creditedAs, roleAsPrinted, sourceUrl } = entry;
  const proof = f.packet.evidence;
  if (proof.type === "vault") {
    const source = playbackSourceSchema.safeParse(current);
    if (!source.success) return null;
    const s = source.data;
    // Match line breaks and the archive section separator used by loadPlaybackProofs.
    if (
      s.id !== proof.sourceId ||
      s.sourceKind !== "vault" ||
      s.attribution !== "page" ||
      s.artistId !== f.artistId ||
      s.url !== entry.sourceUrl ||
      !isPlaybackSource(s) ||
      s.revision !== proof.revision ||
      !s.document
        .split(/[\n\u2029]/u)
        .some(line => line.trim() === roleAsPrinted + " " + creditedAs)
    )
      return null;
  }
  return {
    id: f.id,
    artistId: f.artistId,
    recordingId: f.recordingId,
    recordingTitle: f.subjectTitle,
    creditedAs,
    roleAsPrinted,
    sourceUrl,
  };
}
