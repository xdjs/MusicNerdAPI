import { checkPlaybackSupport } from "./checkPlaybackSupport";
import { findPlaybackTitle } from "./findPlaybackTitle";
import { MIN_EXCERPT_CHARS } from "../generate/const";
import { namesArtist } from "../generate/namesArtist";
import { storyDraftSchema } from "../generate/schemas";
import { indexSchema } from "./channelSchemas";
import { briefSchema, candidateSchema, rawBatchSchema, verdictSchema } from "./draftSchemas";
import type { PlaybackReview, ReviewCandidate } from "./types";
import { eligiblePlaybackDraft } from "./eligiblePlaybackDraft";

/** Check each claim against only the writer's passage, keep the exact quote for review.
 * A model verdict never grants identity, rights, a CTA or publication. */
export async function checkPlaybackDrafts(
  value: unknown,
  drafts: unknown,
): Promise<PlaybackReview> {
  const packet = briefSchema.safeParse(value);
  const batch = rawBatchSchema.safeParse({ stories: drafts });
  if (!packet.success || !batch.success) throw new Error("Invalid playback review input");
  const candidates = batch.data.stories.flatMap(item => {
    const parsed = storyDraftSchema.safeParse(item);
    const good = parsed.success ? eligiblePlaybackDraft(packet.data, parsed.data) : null;
    return good ? [good] : [];
  });
  if (!candidates.length) return { state: "no_candidates", candidates: [] };
  const { target } = packet.data;
  const claims = candidates.map(
    ({ headline, body, source, kind, recordingId, releaseId }, index) => ({
      index,
      kind,
      attribution: source.attribution,
      artist: target.artists.find(a => a.id === source.artistId)?.name ?? "",
      subject:
        (recordingId ? target.recording?.title : releaseId ? target.release?.title : null) ?? null,
      headline,
      text: body,
      document: source.passage,
    }),
  );
  const checks = await checkPlaybackSupport(claims);
  let incomplete = checks.length !== claims.length;
  const priority = { track: 0, album: 1, discovery: 2, artist: 3 };
  const supported = candidates.flatMap(({ source, ...item }, index) => {
    const verdicts = checks.filter(c => indexSchema.safeParse(c).data?.index === index);
    if (verdicts.length !== 1) {
      incomplete = true;
      return [];
    }
    const check = verdictSchema.safeParse(verdicts[0]);
    if (!check.success) {
      incomplete = true;
      return [];
    }
    if (!check.data.supported) return [];
    const excerpt = check.data.excerpt.trim();
    if (
      excerpt.replace(/\s+/gu, " ").length < MIN_EXCERPT_CHARS ||
      !source.passage.includes(excerpt)
    ) {
      incomplete = true;
      return [];
    }
    const title = claims[index].subject;
    if (
      title &&
      [excerpt, source.passage].some(
        text =>
          findPlaybackTitle(
            text,
            title,
            target.artists.map(a => a.name),
          ) < 0,
      )
    ) {
      incomplete = true;
      return [];
    }
    if (item.relatedName && !namesArtist(excerpt, item.relatedName)) return [];
    const result = candidateSchema.safeParse({
      state: "pending_review",
      ...item,
      excerpt,
      sourceKind: source.sourceKind,
      sourceId: source.id,
      sourceRevision: source.revision,
      sourceUrl: source.url,
      attribution: source.attribution,
      artistId: source.artistId,
    });
    return result.success ? [result.data] : [];
  });
  const accepted: ReviewCandidate[] = [];
  for (const item of supported.sort((x, y) => priority[x.kind] - priority[y.kind])) {
    if (accepted.some(c => c.sourceUrl === item.sourceUrl || c.body === item.body)) continue;
    if (accepted.filter(c => c.kind === item.kind).length < 2) accepted.push(item);
  }
  return { state: incomplete ? "incomplete" : "checked", candidates: accepted };
}
