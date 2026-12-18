import type { ArtistRow } from "@/lib/artists/types";
import { acceptDraft } from "./acceptDraft";
import { pickFirstLead } from "./pickFirstLead";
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
 * One story, start to finish, while the full selection is still choosing leads: a quick pick,
 * the same writer, the same source check and photo rule, then saved at once. For an artist
 * with no stories, so there is nothing for it to repeat. Captions wait for the full run: a
 * caption story is shown only once its job has finished. A failure here is never the job's.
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
  const deadline = Date.now() + timeoutMs;
  const left = () => deadline - Date.now();
  const name = artist.name?.trim() ?? "";
  try {
    const articles = passages.filter(p => !p.origin.instagram);
    if (!name || !articles.length || left() < 8000) return undefined;
    const lead = await pickFirstLead(name, articles, Math.min(5000, left() - 6000));
    if (!lead || left() < 5000) return undefined;
    const page = { ...lead, focus: "artist" as const };
    const written = await writeArtistPassage(name, page, Math.min(9000, left() - 3000));
    const draft = acceptDraft(written, [page], name);
    if (!draft) return undefined;
    const [checked] = await verifyStoryDrafts([draft], [page]);
    if (!checked) return undefined;
    const story = await toNewStory(draft, checked.page, artist, storyPhotoOf(artist, artist.id));
    if (!story || !story.origin || left() <= 0) return undefined;
    const id = await saveFirstStory(artist.id, { ...story, independent: true });
    return id ? { index: page.index, id, key: storyPassageKey(story.origin) } : undefined;
  } catch (e) {
    console.error("[writeFirstStory] Error:", e);
    return undefined;
  }
}
