import type { SongHandoffCase } from "@/lib/evals/songHandoffCases";
import { searchExa } from "@/lib/exa/searchExa";
import { acceptDraft } from "@/lib/stories/generate/acceptDraft";
import { artistInstagramSources } from "@/lib/stories/generate/artistInstagramSources";
import { artistSearchQuery } from "@/lib/stories/generate/artistSearchQuery";
import { artistStorySources } from "@/lib/stories/generate/artistStorySources";
import { artistStoryHistory } from "@/lib/stories/generate/artistStoryHistory";
import { namesArtist } from "@/lib/stories/generate/namesArtist";
import { reviewArtistBatch } from "@/lib/stories/generate/reviewArtistBatch";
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
  /** Of those, the pages only the song's research reads: the artist's own run reaches the rest. */
  songOnlyPages: number;
  /** Leftover passages on pages the artist's own run reaches anyway; never handed over. */
  reachedAnyway: number;
  /** Passages set aside because they do not name the song, on pages only the song's research reads. */
  leftover: number;
  /** Their characters, together. */
  leftoverChars: number;
  /** Leads the artist's selection chose from them. */
  leads: number;
  /** Drafts the writer returned copy for. */
  written: number;
  /** Drafts dropped because their event is already told. */
  repeats: number;
  /** Drafts that passed the source check, before the editor. */
  checked: number;
  /** New stories: written, source-checked, told nowhere yet and kept by the editor. */
  stories: { headline: string; url: string }[];
  /** Seconds the hand-off added: choosing leads, writing and the source check. */
  seconds: number;
};

/**
 * Replays a song's research and tries the hand-off on what it sets aside. Only pages the artist's
 * own run would not read count: its saved sources and captions, and the results of its own
 * search, are left out, so a story here is one the artist's stories would otherwise never get.
 * The passages that do not name the song go to the artist's selection and writer, then through
 * the source check and the editor, as an artist's stories do; anything already told is dropped.
 * Reads the staging database (the artist's told stories) and writes nothing.
 *
 * @param input - The staging artist and the song.
 * @returns The counts that could decide whether to run the hand-off, and the stories it gave.
 */
export async function runSongHandoff(input: SongHandoffCase): Promise<SongHandoffResult> {
  const documents = await songResearchDocuments(input.artistId, input.artistName, input.track);
  // The artist's run searches only when its saved sources are thin. Counting its search every
  // time errs against the hand-off.
  const reached = new Set(
    [
      ...(await artistStorySources(input.artistId)),
      ...(await artistInstagramSources(input.artistId)),
      ...(await searchExa(artistSearchQuery(input.artistName), 10, 48000)),
    ].map(page => page.url),
  );
  const songOnly = documents.filter(d => !reached.has(d.url));
  const history = await artistStoryHistory(input.artistId);
  const told = [...history, ...(await songStoriesTold(input.artistId))];
  const headlines = told.map(s => s.headline);
  const used = new Set(history.flatMap(s => (s.proof ? [s.proof] : [])));
  const leftover = songLeftoverPassages(input.artistName, songOnly, input.track, used);
  const counts = {
    pages: documents.length,
    longestPage: Math.max(0, ...documents.map(d => d.text.length)),
    songOnlyPages: songOnly.length,
    reachedAnyway: songLeftoverPassages(
      input.artistName,
      documents.filter(d => reached.has(d.url)),
      input.track,
      used,
    ).length,
    leftover: leftover.length,
    leftoverChars: leftover.reduce((sum, p) => sum + p.text.length, 0),
  };
  if (!leftover.length)
    return { ...counts, leads: 0, written: 0, repeats: 0, checked: 0, stories: [], seconds: 0 };
  const started = Date.now();
  const leads = (await selectArtistLeads(input.artistName, leftover, headlines, 60000))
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
    if ([...headlines, ...fresh.map(d => d.headline)].some(h => sameEvent(h, draft.headline)))
      continue;
    fresh.push(draft);
  }
  const checked = await verifyStoryDrafts(fresh, leads);
  const kept = await reviewArtistBatch(input.artistName, checked, told, () => {});
  return {
    ...counts,
    leads: leads.length,
    written: drafts.length,
    repeats: drafts.length - fresh.length,
    checked: checked.length,
    stories: kept.map(({ draft, page }) => ({ headline: draft.headline, url: page.url })),
    seconds: Math.round((Date.now() - started) / 100) / 10,
  };
}
