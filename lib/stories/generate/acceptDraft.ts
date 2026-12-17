import { namesArtist } from "@/lib/stories/generate/namesArtist";
import type {
  RejectStory,
  RejectionReason,
  StoryCitation,
  StoryDraft,
} from "@/lib/stories/generate/types";

/**
 * The rules MNTV only asked the model for, checked in code: a real citation, non-empty copy,
 * and for a discovery story an artist the copy names who doesn't share a word of the artist's
 * name. An artist story carries no recommendation.
 *
 * @param draft - One draft.
 * @param citations - The citations it may point to.
 * @param artistName - The artist the stories are about.
 * @param reject - Records a rejected draft without saving its copy.
 * @returns The draft, cleaned, or null to drop it.
 */
export function acceptDraft(
  draft: StoryDraft,
  citations: StoryCitation[],
  artistName: string,
  reject?: RejectStory,
): StoryDraft | null {
  const drop = (reason: RejectionReason) => {
    reject?.(draft, reason);
    return null;
  };
  if (draft.writerFailed) return drop("writer_failed");
  const headline = draft.headline.trim();
  const text = draft.text.trim();
  if (!headline || !text) return drop("empty_copy");
  if (!citations.some(c => c.index === draft.citIndex)) return drop("missing_citation");
  if (draft.kind !== "discovery") return { ...draft, headline, text, recommendedArtist: null };
  const pick = draft.recommendedArtist?.trim() ?? "";
  if (!pick) return drop("missing_recommendation");
  if (!namesArtist(`${headline}\n${text}`, pick)) return drop("recommendation_not_named");
  const words = (s: string) =>
    s
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter(w => w.length > 1);
  const own = new Set(words(artistName));
  if (words(pick).some(w => own.has(w))) return drop("recommendation_overlaps_artist");
  return { ...draft, headline, text, recommendedArtist: pick };
}
