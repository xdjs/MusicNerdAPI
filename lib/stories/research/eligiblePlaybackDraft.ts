import { namesArtist } from "../generate/namesArtist";
import type { StoryDraft } from "../generate/types";
import type { ResearchBrief, RankedSource } from "./types";

function scope(brief: ResearchBrief, source: RankedSource, kind: StoryDraft["kind"]) {
  if (kind === "track" || (kind === "discovery" && brief.discovery === "direct"))
    return brief.target.recording && source.lead === "recording"
      ? { recordingId: brief.target.recording.id, releaseId: null }
      : null;
  if (kind === "album")
    return brief.target.release && source.lead === "release"
      ? { releaseId: brief.target.release.id, recordingId: null }
      : null;
  return { recordingId: null, releaseId: null };
}
function connection(artist: string, pick: string, claim: string, quote: string) {
  return (
    !!pick &&
    pick.length <= 200 &&
    artist.toLowerCase() !== pick.toLowerCase() &&
    namesArtist(claim, pick) &&
    namesArtist(quote, pick)
  );
}

export function eligiblePlaybackDraft(brief: ResearchBrief, draft: StoryDraft) {
  const { kind, citIndex } = draft;
  const headline = draft.headline.trim(),
    body = draft.text.trim();
  if (
    !brief.missing.includes(kind) ||
    !headline ||
    !body ||
    Array.from(headline).length > 120 ||
    Array.from(body).length > 400
  )
    return null;
  const source = brief.evidence.find(e => e.index === citIndex);
  if (!source) return null;
  const target = scope(brief, source, kind);
  if (!target) return null;
  const account = brief.target.artists.find(a => a.id === source.artistId);
  const claim = headline + "\n" + body;
  if (
    !account ||
    (source.attribution !== "page" &&
      /["“”]|\b(said|says|told|spoke|speaks|revealed|explains|sang|sings|singing)\b/iu.test(claim))
  )
    return null;
  const relatedName = kind === "discovery" ? (draft.recommendedArtist?.trim() ?? "") : null;
  if (relatedName !== null && !connection(account.name, relatedName, claim, source.passage))
    return null;
  return { ...target, headline, body, kind, relatedName, source };
}
