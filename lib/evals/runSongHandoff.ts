import type { SongHandoffCase } from "@/lib/evals/songHandoffCases";
import { acceptDraft } from "@/lib/stories/generate/acceptDraft";
import { artistStoryHistory } from "@/lib/stories/generate/artistStoryHistory";
import { namesArtist } from "@/lib/stories/generate/namesArtist";
import { sameEvent } from "@/lib/stories/generate/sameEvent";
import { selectArtistLeads } from "@/lib/stories/generate/selectArtistLeads";
import { songLeftoverPassages } from "@/lib/stories/generate/songLeftoverPassages";
import { songResearchDocuments } from "@/lib/stories/generate/songResearchDocuments";
import { songStoriesTold } from "@/lib/stories/generate/songStoriesTold";
import { verifyStoryDrafts } from "@/lib/stories/generate/verifyStoryDrafts";
import { writeArtistPassage } from "@/lib/stories/generate/writeArtistPassage";

/** The most leads written for one song: what one wave of the artist's writer takes. */
const WRITE_MAX = 6;

/** What replaying one song's research gave. Headlines and public URLs only, never page text. */
export type SongHandoffResult = {
  /** Documents the song's research read. */
  pages: number;
  /** Characters in the longest of them. */
  longestPage: number;
  /** Pages with any leftover passage. */
  leftoverPages: number;
  /** Passages set aside because they do not name the song. */
  leftover: number;
  /** Their characters, together. */
  leftoverChars: number;
  /** Leads the artist's selection chose from them. */
  leads: number;
  /** Drafts the writer returned copy for. */
  written: number;
  /** Drafts dropped because their event is already told. */
  repeats: number;
  /** New stories: written, source-checked, and told nowhere yet. */
  stories: { headline: string; url: string }[];
  /** Seconds the hand-off added: choosing leads, writing and the source check. */
  seconds: number;
};

/**
 * Replays a song's research and tries the hand-off on what it sets aside: the passages that do
 * not name the song go to the artist's own selection and writer, then through the source check,
 * and anything already told is dropped. Reads the staging database (the artist's told stories)
 * and writes nothing.
 *
 * @param input - The staging artist and the song.
 * @returns The counts that could decide whether to run the hand-off, and the stories it gave.
 */
export async function runSongHandoff(input: SongHandoffCase): Promise<SongHandoffResult> {
  const documents = await songResearchDocuments(input.artistId, input.artistName, input.track);
  const history = await artistStoryHistory(input.artistId);
  const told = [...history, ...(await songStoriesTold(input.artistId))].map(s => s.headline);
  const used = new Set(history.flatMap(s => (s.proof ? [s.proof] : [])));
  const leftover = songLeftoverPassages(input.artistName, documents, input.track, used);
  const counts = {
    pages: documents.length,
    longestPage: Math.max(0, ...documents.map(d => d.text.length)),
    leftoverPages: new Set(leftover.map(p => p.url)).size,
    leftover: leftover.length,
    leftoverChars: leftover.reduce((sum, p) => sum + p.text.length, 0),
  };
  if (!leftover.length)
    return { ...counts, leads: 0, written: 0, repeats: 0, stories: [], seconds: 0 };
  const started = Date.now();
  const leads = (await selectArtistLeads(input.artistName, leftover, told, 60000))
    .filter(lead => lead.focus === "artist")
    .slice(0, WRITE_MAX);
  const drafts = (
    await Promise.allSettled(leads.map(lead => writeArtistPassage(input.artistName, lead, 30000)))
  ).flatMap(result => {
    const kept =
      result.status === "fulfilled" && acceptDraft(result.value, leads, input.artistName);
    return kept ? [kept] : [];
  });
  const fresh: typeof drafts = [];
  for (const draft of drafts) {
    // A story that names the song being played is the song's own, not a leftover.
    if (namesArtist(`${draft.headline}\n${draft.text}`, input.track)) continue;
    if ([...told, ...fresh.map(d => d.headline)].some(h => sameEvent(h, draft.headline))) continue;
    fresh.push(draft);
  }
  const checked = await verifyStoryDrafts(fresh, leads);
  return {
    ...counts,
    leads: leads.length,
    written: drafts.length,
    repeats: drafts.length - fresh.length,
    stories: checked.map(({ draft, page }) => ({ headline: draft.headline, url: page.url })),
    seconds: Math.round((Date.now() - started) / 100) / 10,
  };
}
