import type { ArtistRow } from "@/lib/artists/types";
import { acceptDraft } from "./acceptDraft";
import { ARTIST_STORY_LIMIT, STORIES_PER_KIND } from "./const";
import { distinctPassage } from "./distinctPassage";
import { reviewArtistBatch } from "./reviewArtistBatch";
import { saveStoryNow } from "./saveStoryNow";
import { storyPassageKey } from "./storyPassageKey";
import { storyPhotoOf } from "./storyPhotoOf";
import { toNewStory } from "./toNewStory";
import type { RejectStory, StoryCitation, StoryDraft } from "./types";
import { verifyStoryDrafts } from "./verifyStoryDrafts";

type Checked = { draft: StoryDraft; page: StoryCitation };

/**
 * Tells an artist's stories as they are written, instead of all at once after the last one:
 * each draft gets the same source check, the same editor and the same photo rule, and is saved
 * the moment it passes. The editor reviews whatever is ready together, against the artist's
 * stories and the ones already kept in this run. A draft that is not finished when the desk
 * closes, or whose check or review failed, is left for the job's check. Captions wait for that
 * check too: a caption story is shown only once its job has finished.
 *
 * @param artist - The artist.
 * @param history - The artist's current stories.
 * @returns `offer` takes a draft as its writer returns it; `close` stops the desk and reports.
 */
export function storyDesk(artist: ArtistRow, history: Pick<StoryDraft, "headline" | "text">[]) {
  const name = artist.name?.trim() ?? "";
  const saved = new Map<StoryDraft, { id: string; key: string }>();
  const rejected = new Map<StoryDraft, Parameters<RejectStory>>();
  const written = new Map<StoryDraft, StoryDraft>();
  const kept: Checked[] = [];
  const waiting: Checked[] = [];
  const work: Promise<unknown>[] = [];
  const saving = new Set<Promise<unknown>>();
  const photos = new Map<string, Promise<string | null>>();
  const artistPhoto = storyPhotoOf(artist, artist.id);
  let closed = false;
  let reviewing = false;
  const reject: RejectStory = (draft, reason, issue) => {
    const original = written.get(draft);
    if (original) rejected.set(original, [original, reason, issue]);
  };
  const room = ({ draft, page }: Checked, taken: Checked[]) =>
    distinctPassage(
      page,
      taken.map(t => t.page),
    ) &&
    taken.filter(t => t.draft.kind === draft.kind).length <
      (draft.kind === "artist" ? ARTIST_STORY_LIMIT : STORIES_PER_KIND);
  const save = async ({ draft, page }: Checked) => {
    const story = await toNewStory(draft, page, artist, artistPhoto, photos);
    if (!story) return reject(draft, "missing_image");
    if (closed || !story.origin) return;
    const insert = saveStoryNow(artist.id, { ...story, independent: true });
    saving.add(insert);
    const id = await insert;
    if (id) saved.set(written.get(draft)!, { id, key: storyPassageKey(story.origin) });
  };
  const review = async () => {
    if (reviewing) return;
    reviewing = true;
    try {
      while (waiting.length && !closed) {
        const batch: Checked[] = [];
        for (const item of waiting.splice(0)) if (room(item, [...kept, ...batch])) batch.push(item);
        const told = [...history, ...kept.map(k => k.draft)];
        const passed = await reviewArtistBatch(name, batch, told, reject).catch(() => []);
        kept.push(...passed);
        work.push(...passed.map(item => save(item).catch(() => undefined)));
      }
    } finally {
      reviewing = false;
    }
  };
  const check = async (draft: StoryDraft, page: StoryCitation) => {
    const [checked] = await verifyStoryDrafts([draft], [page], reject);
    if (!checked || closed) return;
    waiting.push(checked);
    await review();
  };
  return {
    offer(draft: StoryDraft, page: StoryCitation) {
      const clean = acceptDraft(draft, [page], name);
      if (!clean || !page.origin || page.origin.instagram || closed) return;
      written.set(clean, draft);
      work.push(check(clean, page).catch(() => undefined));
    },
    async close(deadline: number) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const settled = async () => {
        for (let seen = -1; seen < work.length;) {
          seen = work.length;
          await Promise.all(work);
        }
      };
      const late = new Promise<void>(resolve => {
        timer = setTimeout(resolve, Math.max(0, deadline - Date.now()));
      });
      await Promise.race([settled(), late]);
      clearTimeout(timer);
      closed = true;
      await Promise.allSettled([...saving]);
      return { saved, rejected };
    },
  };
}
