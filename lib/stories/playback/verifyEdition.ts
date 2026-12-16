import { isPlaybackSource } from "./isPlaybackSource";
import { isPlaybackUrl } from "./isPlaybackUrl";
import { reviewDigest } from "./reviewDigest";
import { editionSchema, playbackSourceSchema } from "./schemas";
import type { VerifiedEdition } from "./types";

const normalize = (s: string) => s.normalize("NFKC").replace(/\s+/g, " ").trim();

/** Recheck the original and the exact display edition. Never project a whole row. */
export function verifyEdition(value: unknown, current: unknown): VerifiedEdition | null {
  const parsed = editionSchema.safeParse(value);
  const source = playbackSourceSchema.safeParse(current);
  if (!parsed.success || !source.success) return null;
  const r = parsed.data;
  const s = source.data;
  if (
    !r.displayCleared ||
    r.withdrawn ||
    Date.parse(r.validUntil) <= Date.now() ||
    r.reviewDigest !== reviewDigest(r)
  )
    return null;
  if (
    r.sourceId !== s.id ||
    r.sourceKind !== s.sourceKind ||
    r.artistId !== s.artistId ||
    r.sourceRevision !== s.revision ||
    r.sourceUrl !== s.url
  )
    return null;
  const excerpt = normalize(r.excerpt);
  if (excerpt.length < 40 || !normalize(s.document).includes(excerpt)) return null;
  if (!isPlaybackSource(s) || (r.imageUrl !== null && !isPlaybackUrl(r.imageUrl))) return null;
  const { recordingId, releaseId, format, headline, body: text, kind } = r;
  if (format === "standard" && (headline !== r.originalHeadline || text !== r.originalBody))
    return null;
  if (format === "compact" && (Array.from(headline).length > 60 || Array.from(text).length > 200))
    return null;
  if (recordingId && releaseId) return null;
  const scope = recordingId ? "recording" : releaseId ? "release" : "artist";
  if (
    (kind === "artist" && scope !== "artist") ||
    (kind === "track" && scope !== "recording") ||
    (kind === "album" && scope !== "release") ||
    (kind === "discovery" && scope === "release")
  )
    return null;
  if (
    (r.ctaLabel !== null || r.ctaUrl !== null) &&
    (kind !== "discovery" || r.ctaLabel !== "Play" || !r.ctaUrl || !isPlaybackUrl(r.ctaUrl))
  )
    return null;
  return {
    recordingId,
    releaseId,
    format,
    card: {
      id: r.storyId,
      artistId: r.artistId,
      kind,
      scope,
      headline,
      text,
      imageUrl: r.imageUrl,
      cta: r.ctaUrl ? { label: "Play", url: r.ctaUrl } : null,
      source: {
        title: r.sourceTitle,
        attribution: s.attribution,
        url: s.url,
        citation: { version: 1, headline, text, url: s.url, excerpt: r.excerpt },
      },
    },
  };
}
