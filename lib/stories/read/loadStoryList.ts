import { rotateArtistStories } from "./rotateArtistStories";
import type { Subject } from "../playback/types";
import type { StoryTarget } from "../types";
import { loadStoryInventory } from "../facts/loadStoryInventory";
import { loadReviewBindings } from "./loadReviewBindings";
import { loadSavedStories } from "./loadSavedStories";
import { mergeReadCards } from "./mergeReadCards";
import type { Reader } from "./types";

/** One eligibility path for title, MCP and exact requests. Only reviewed rows can claim recording scope. */
export async function loadStoryList(
  tx: Reader,
  artistId: string,
  subject: Subject | null,
  target: StoryTarget | null,
  grouped = false,
) {
  const saved = await loadSavedStories(
    tx,
    artistId,
    target ?? { track: null, album: null },
    !!subject,
    grouped,
  );
  if (!subject) return { cards: mergeReadCards(saved, [], []), credits: [] };
  const { editions, credits } = await loadStoryInventory(tx, subject);
  const legacy = target ? saved : saved.filter(c => c.card.kind === "support");
  if (!editions.length && !legacy.length) return { cards: [], credits };
  const scope = target?.track ? "recording" : target?.album ? "release" : "artist";
  const chosen = target
    ? editions.filter(e => {
        if (!grouped) return e.card.scope === scope;
        if (e.card.scope === "recording")
          return !!subject.recordingId && e.recordingId === subject.recordingId;
        if (e.card.scope === "release")
          return !!subject.releaseId && e.releaseId === subject.releaseId;
        return e.card.artistId === artistId;
      })
    : editions;
  const urls = [...legacy, ...chosen].flatMap(e => (e.card.source ? [e.card.source.url] : []));
  const bindings = await loadReviewBindings(tx, subject.artistIds, urls);
  const eligible = mergeReadCards(legacy, chosen, bindings);
  const cards =
    !target && subject.match === "recording"
      ? rotateArtistStories(eligible, chosen, subject.artistIds)
      : eligible;
  return { cards, credits };
}
