import type { ArtistRow } from "@/lib/artists/types";
import { acceptDraft } from "./acceptDraft";
import { pickFirstLeads } from "./pickFirstLeads";
import { saveFirstStory } from "./saveFirstStory";
import { storyPassageKey } from "./storyPassageKey";
import { storyPhotoOf } from "./storyPhotoOf";
import { toNewStory } from "./toNewStory";
import type { ArtistPassage } from "./types";
import { verifyStoryDrafts } from "./verifyStoryDrafts";
import { writeArtistPassage } from "./writeArtistPassage";

/** The saved first story: its passage, its row and the receipt for the job's `storyEvidence`. */
export type FirstStory = { index: number; id: string; key: string };

/**
 * One story, start to finish, while the full selection is still choosing leads: a quick pick of
 * up to three leads, each through the same writer, the same source check and photo rule, and
 * the first to pass is saved at once. Three, because the writer abstains from some passages and
 * the check rejects some drafts. For an artist with no stories, so there is nothing for it to
 * repeat. Captions wait for the full run: a caption story is shown only once its job has
 * finished. A failure here is never the job's; why nothing was saved goes to the log.
 *
 * @param artist - The artist.
 * @param passages - The run's passages, strongest first.
 * @param timeoutMs - The time the selection has; nothing is saved after it.
 * @returns What was saved, or undefined.
 */
export async function writeFirstStory(
  artist: ArtistRow,
  passages: ArtistPassage[],
  timeoutMs: number,
): Promise<FirstStory | undefined> {
  const started = Date.now();
  const left = () => started + timeoutMs - Date.now();
  const name = artist.name?.trim() ?? "";
  const none = (why: unknown) => {
    console.warn(`[writeFirstStory] none after ${Date.now() - started}ms:`, why);
    return undefined;
  };
  try {
    const articles = passages.filter(p => !p.origin.instagram);
    if (!name || !articles.length) return none("no_articles");
    if (left() < 8000) return none("no_time");
    const leads = await pickFirstLeads(name, articles, Math.min(5000, left() - 6000));
    if (!leads.length) return none("no_pick");
    if (left() < 5000) return none("no_time_to_write");
    const artistPhoto = storyPhotoOf(artist, artist.id);
    let saved: Promise<FirstStory | undefined> = Promise.resolve(undefined);
    const tell = async (lead: ArtistPassage): Promise<FirstStory> => {
      const page = { ...lead, focus: "artist" as const };
      const written = await writeArtistPassage(name, page, Math.min(9000, left() - 3000));
      let why = "unsupported";
      const draft = acceptDraft(written, [page], name, (_, reason) => (why = reason));
      if (!draft) throw new Error(why);
      const [checked] = await verifyStoryDrafts([draft], [page], (_, reason) => (why = reason));
      if (!checked) throw new Error(why);
      const story = await toNewStory(draft, checked.page, artist, artistPhoto);
      const origin = story?.origin;
      if (!story || !origin) throw new Error("missing_image");
      // One at a time, so two leads that pass together cannot both be the first story.
      saved = saved.then(async first => {
        if (first || left() <= 0) return first;
        const id = await saveFirstStory(artist.id, { ...story, independent: true });
        return id ? { index: page.index, id, key: storyPassageKey(origin) } : undefined;
      });
      const told = await saved;
      if (told?.index !== page.index) throw new Error(told ? "not_first" : "not_saved");
      return told;
    };
    const told = await Promise.any(leads.map(tell));
    console.debug(`[writeFirstStory] saved after ${Date.now() - started}ms`);
    return told;
  } catch (e) {
    return none(e instanceof AggregateError ? e.errors.map(x => x?.message ?? String(x)) : e);
  }
}
