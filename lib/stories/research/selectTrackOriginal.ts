import { isPlaybackUrl } from "../playback/isPlaybackUrl";
import { albumLinksSchema } from "./schemas";
import type { ResearchTarget } from "./types";
function key(s: string) {
  return s
    .normalize("NFD")
    .replace(/(?<=\p{Script=Latin})\p{M}+/gu, "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/**
 * One-hop lead from the existing page reader. A trusted worker supplies the
 * reviewed album/artist/recording binding. No inferred URL, crawl or redirect.
 * Let the original reader recheck DNS, access and ownership before use.
 */
export function selectTrackOriginal(target: ResearchTarget, input: unknown): string | null {
  const row = albumLinksSchema.safeParse(input);
  if (!row.success || !target.recording) return null;
  const { verifiedAlbum, resolvedUrl, artistId, recordingId, links } = row.data;
  const account = target.artists.find(a => a.id === artistId);
  if (
    !account ||
    account.recordingConflict ||
    recordingId !== target.recording.id ||
    verifiedAlbum !== resolvedUrl
  )
    return null;
  const base = new URL(verifiedAlbum);
  if (base.search || base.hash || !/^\/(?:albums?|releases?)\/[^/]+\/?$/.test(base.pathname))
    return null;
  const title = key(target.recording.title);
  if (!title) return null;
  // Slugs may omit internal apostrophes. Never prefer one rendering if both exist.
  const joined = key(target.recording.title.replace(/(?<=\p{L})['’](?=\p{L})/gu, ""));
  const matches = new Set<string>();
  for (const link of links) {
    if (!isPlaybackUrl(link)) continue;
    const url = new URL(link);
    const slug = /^\/(?:tracks?|songs?)\/([\p{L}\p{N}_-]+)\/?$/u.exec(url.pathname)?.[1];
    if (
      !slug ||
      url.origin !== base.origin ||
      url.search ||
      url.hash ||
      ![title, joined].includes(key(slug))
    )
      continue;
    matches.add(link);
  }
  return matches.size === 1 ? [...matches][0] : null;
}
