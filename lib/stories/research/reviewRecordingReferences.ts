import { distinctPlaybackSources } from "./distinctPlaybackSources";
import { inspectPlaybackTitle } from "./inspectPlaybackTitle";
import type { RecordingReference, ResearchTarget } from "./types";

/** Short original, alternate version or a title only in the heading. For private inspection, never a model citation. */
export function reviewRecordingReferences(target: ResearchTarget, rows: unknown[]) {
  const refs: RecordingReference[] = [];
  if (!target.recording) return refs;
  const names = target.artists.map(a => a.name);
  const matches = (s: string) => inspectPlaybackTitle(s, target.recording?.title, names);
  for (const { heading, document, ...source } of distinctPlaybackSources(rows)) {
    const artist = target.artists.find(a => a.id === source.artistId);
    if (!artist || artist.recordingConflict || refs.some(ref => ref.url === source.url)) continue;
    const hit = matches(document);
    const body = document.replace(/\s+/gu, " ").trim();
    const originalTitle = source.attribution === "page" ? heading?.trim() || null : null;
    const titleHit = originalTitle ? matches(originalTitle) : null;
    const issue = hit?.issue ?? titleHit?.issue;
    if (!issue && (hit ? body.length >= 40 : !titleHit)) continue;
    refs.push({
      ...source,
      reason: issue ?? (hit ? "short" : "heading"),
      heading: originalTitle,
      preview: body.slice(0, 320).replace(/[\uD800-\uDBFF]$/, ""),
    });
    if (refs.length === 8) break;
  }
  return refs;
}
