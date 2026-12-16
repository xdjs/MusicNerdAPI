import { extractArticleLinks } from "@/lib/pages/extractArticleLinks";
import { selectTrackOriginal } from "./selectTrackOriginal";
import type { z } from "zod";
import type { releaseApprovalSchema, releaseResponseSchema } from "./schemas";
import type { ResearchTarget } from "./types";

/** Select a recording only through a link on the approved release page. */
export function storefrontTrackUrl(
  target: ResearchTarget,
  approval: z.infer<typeof releaseApprovalSchema>,
  album: z.infer<typeof releaseResponseSchema>,
  track: z.infer<typeof releaseResponseSchema>,
) {
  const { artistId, recordingId, verifiedAlbum } = approval;
  const expected = new URL(verifiedAlbum);
  if (
    expected.href !== verifiedAlbum ||
    !/^[a-z0-9-]+\.bandcamp\.com$/.test(expected.hostname) ||
    expected.search ||
    expected.hash ||
    !/^\/album\/[a-z0-9-]+$/.test(expected.pathname)
  )
    return null;
  const url = selectTrackOriginal(target, {
    artistId,
    recordingId,
    verifiedAlbum,
    resolvedUrl: album.resolvedUrl,
    links: extractArticleLinks(album.html, verifiedAlbum),
  });
  if (!url || url !== track.resolvedUrl) return null;
  return { url, origin: expected.origin };
}
