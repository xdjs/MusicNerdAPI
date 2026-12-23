import type { ArtistRow } from "@/lib/artists/types";
import { draftFirstStory } from "./draftFirstStory";
import { pickFirstLeads } from "./pickFirstLeads";
import { sameEvent } from "./sameEvent";
import { saveFirstStory } from "./saveFirstStory";
import { storyPassageKey } from "./storyPassageKey";
import { storyPhotoOf } from "./storyPhotoOf";
import { toNewStory } from "./toNewStory";
import type { ArtistPassage } from "./types";

/** A saved first story: its passage, its row and the receipt for the job's `storyEvidence`. */
export type FirstStory = { index: number; id: string; key: string };

/**
 * Save up to three independent articles as the leads are chosen. Captions wait for the
 * full run. A failure here leaves the main job running.
 * Respect the selection deadline and return the receipts in save order.
 */
export async function writeFirstStory(
  artist: ArtistRow,
  passages: ArtistPassage[],
  timeoutMs: number,
  previous: string[] = [],
  song?: string,
): Promise<FirstStory[]> {
  const started = Date.now();
  const left = () => started + timeoutMs - Date.now();
  const name = artist.name?.trim() ?? "";
  const none = (why: unknown) => {
    console.warn(`[writeFirstStory] none after ${Date.now() - started}ms:`, why);
    return [];
  };
  try {
    const articles = passages.filter(p => !p.origin.instagram);
    if (!name || !articles.length) return none("no_articles");
    if (left() < 8000) return none("no_time");
    const leads = await pickFirstLeads(
      name,
      articles,
      Math.min(5000, left() - 6000),
      previous,
      song,
    );
    if (!leads.length) return none("no_pick");
    if (left() < 5000) return none("no_time_to_write");
    const artistPhoto = storyPhotoOf(artist, artist.id);
    const told: FirstStory[] = [];
    const headlines = [...previous];
    let saving: Promise<unknown> = Promise.resolve();
    const tell = async (lead: ArtistPassage): Promise<void> => {
      const { draft, page } = await draftFirstStory(
        name,
        lead,
        Math.min(9000, left() - 3000),
        song,
      );
      const story = await toNewStory(draft, page, artist, artistPhoto);
      const origin = story?.origin;
      if (!story || !origin) throw new Error("missing_image");
      // One at a time: each save counts the stories this run has saved before it.
      const save = saving.then(async () => {
        if (left() <= 0) return false;
        // These are written side by side: one event must not be saved twice, nor one already
        // told be told again in other words.
        if (headlines.some(headline => sameEvent(headline, story.headline)))
          throw new Error("duplicate_event");
        const id = await saveFirstStory(
          artist.id,
          { ...story, independent: true },
          told.length,
          song ? { track: song, album: null } : undefined,
        );
        if (id) {
          headlines.push(story.headline);
          told.push({ index: page.index, id, key: storyPassageKey(origin) });
          console.debug(`[writeFirstStory] saved ${told.length} after ${Date.now() - started}ms`);
        }
        return !!id;
      });
      saving = save.catch(() => undefined);
      if (!(await save)) throw new Error("not_saved");
    };
    // Whatever is still unsettled when the selection's time is up is left behind.
    const settled = Promise.allSettled(leads.map(tell));
    const results = await Promise.race([
      settled,
      new Promise<undefined>(done => setTimeout(done, Math.max(0, left()))),
    ]);
    if (told.length) return [...told];
    return none(
      results
        ? results.map(r => (r.status === "rejected" ? (r.reason?.message ?? String(r.reason)) : ""))
        : "no_time_to_finish",
    );
  } catch (e) {
    return none(e);
  }
}
