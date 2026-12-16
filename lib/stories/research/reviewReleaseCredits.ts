import { createHash } from "node:crypto";
import { briefSchema, releaseApprovalSchema, releaseResponseSchema } from "./schemas";

import { normalizeCreditName } from "./normalizeCreditName";
import { matchReleaseTrack } from "./matchReleaseTrack";
import { parsePrintedCredit } from "./parsePrintedCredit";

/**
 * Read-only check of two already retrieved pages on an approved artist storefront.
 * The caller owns permissions, withdrawal checks and safe fetching on both hops.
 * These are untrusted printed bylines for comparison. No writer input, identity
 * inference, publication grant or evidence that any existing credit is wrong.
 */
export function reviewReleaseCredits(
  value: unknown,
  approval: unknown,
  albumPage: unknown,
  songPage: unknown,
  now = new Date(),
) {
  const parsed = briefSchema.safeParse(value);
  const binding = releaseApprovalSchema.safeParse(approval);
  const album = releaseResponseSchema.safeParse(albumPage);
  const track = releaseResponseSchema.safeParse(songPage);
  if (
    !parsed.success ||
    !binding.success ||
    !album.success ||
    !track.success ||
    !Number.isFinite(now.getTime())
  )
    return null;

  const match = matchReleaseTrack(parsed.data, binding.data, album.data, track.data, now);
  if (!match) return null;
  const { album: a, song: s, item, position, url, titleReview } = match;
  const { artistId, recordingId, releaseId, verifiedAlbum } = binding.data;
  const { target, credits } = parsed.data;
  // Preserve a group credit exactly. Never split "A and B" into two identities.
  const field = s.creditText === undefined ? "description" : "creditText";
  const text = s[field];
  if (!text || text.length > 3000) return null;
  const bylines = text
    .split(/\r\n?|\n/)
    .map(l => l.trim())
    .filter(Boolean);
  if (bylines.length > 30 || (field === "description" && bylines.length !== 1)) return null;
  const lines = bylines.flatMap(printed => {
    const claim = parsePrintedCredit(printed);
    if (!claim) return [];
    const existing = (credits ?? []).filter(c => c.role === claim.role);
    const status =
      existing.length === 0
        ? "unlisted_role"
        : existing.some(
              c => normalizeCreditName(c.creditedAs) === normalizeCreditName(claim.byline),
            )
          ? "same_print"
          : "different_byline";
    return [{ role: claim.role, printed, status }];
  });
  if (!lines.length) return null;
  const revision = createHash("sha256")
    .update(
      JSON.stringify([
        binding.data,
        target,
        credits ?? [],
        position,
        item.name,
        a.byArtist,
        s.name,
        s.duration,
        url,
        field,
        text,
      ]),
    )
    .digest("hex");
  return {
    state: "review",
    titleReview,
    printedTitle: s.name,
    recordingId,
    artistId,
    releaseId,
    verifiedAlbum,
    url,
    position,
    field,
    revision,
    lines,
    skipped: bylines.length - lines.length,
  };
}
