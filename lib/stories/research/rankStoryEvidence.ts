import { inspectPlaybackTitle } from "./inspectPlaybackTitle";
import { distinctPlaybackSources } from "./distinctPlaybackSources";
import type { RankedSource, ResearchTarget } from "./types";

function windowOf(text: string, index: number) {
  let start = Math.max(0, Math.min(text.length - 1600, index - 480));
  if (/[\uDC00-\uDFFF]/.test(text.charAt(start))) start++;
  return text.slice(start, start + 1600).replace(/[\uD800-\uDBFF]$/, "");
}
/** Number only eligible originals and carry their exact source identity through the check. */
export function rankStoryEvidence(target: ResearchTarget, rows: unknown[]): RankedSource[] {
  const names = target.artists.map(a => a.name);
  const choices = distinctPlaybackSources(rows)
    .filter(s => s.document.replace(/\s+/gu, " ").trim().length >= 40)
    .filter(s => target.artists.some(a => s.artistId === a.id))
    .map(({ document, heading, ...s }) => {
      const title = target.recording?.title;
      const match = inspectPlaybackTitle(document, title, names);
      const header =
        heading && s.attribution === "page" ? inspectPlaybackTitle(heading, title, names) : null;
      // An alternate edition or header-only mention belongs in private review.
      // It cannot become an artist fact just because the track slot is blocked.
      if (match?.issue || header?.issue || (!match && header)) return null;
      const album = inspectPlaybackTitle(document, target.release?.title);
      if (album?.issue && !match) return null;
      const track = match?.index ?? -1,
        release = album?.index ?? -1;
      const lead =
        track >= 0
          ? ("recording" as const)
          : release >= 0
            ? ("release" as const)
            : ("artist" as const);
      const passage = windowOf(document, track >= 0 ? track : release);
      const priority =
        { recording: 0, release: 4, artist: 8 }[lead] +
        { caption: 0, shared_caption: 1, page: 2, video_description: 3 }[s.attribution];
      return { ...s, passage, lead, priority };
    })
    .filter(p => p !== null)
    .filter(p => p.passage.trim().length >= 40)
    .filter(
      p =>
        p.lead !== "recording" ||
        !target.artists.some(a => a.id === p.artistId && a.recordingConflict),
    )
    .sort((x, y) => x.priority - y.priority);
  const numbered: RankedSource[] = [];
  const count = { recording: 0, release: 0, artist: 0 };
  // Reserve slots for context while preventing a popular repost from taking over the packet.
  for (const { priority, ...s } of choices) {
    void priority;
    if (count[s.lead] >= { recording: 4, release: 2, artist: 4 }[s.lead]) continue;
    if (numbered.some(v => v.url === s.url || v.passage === s.passage)) continue;
    numbered.push({ ...s, index: numbered.length + 1 });
    count[s.lead]++;
    if (numbered.length === 8) break;
  }
  return numbered;
}
