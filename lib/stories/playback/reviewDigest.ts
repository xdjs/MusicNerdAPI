import { createHash } from "node:crypto";
import type { EditionRow } from "./types";

/**
 * Detect changes since the editorial and display-rights decision. The digest is
 * not a signature. Only the reviewer role can set it or grant display permission.
 */
export function reviewDigest(row: EditionRow): string {
  return createHash("sha256")
    .update(
      JSON.stringify([
        "playback:1",
        row.storyId,
        row.artistId,
        row.kind,
        row.originalHeadline,
        row.originalBody,
        row.recordingId,
        row.releaseId,
        row.format,
        row.headline,
        row.body,
        row.imageUrl,
        row.ctaLabel,
        row.ctaUrl,
        row.sourceKind,
        row.sourceId,
        row.sourceUrl,
        row.sourceTitle,
        row.sourceRevision,
        row.excerpt,
        row.validUntil,
      ]),
    )
    .digest("hex");
}
