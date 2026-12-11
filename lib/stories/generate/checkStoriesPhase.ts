import type { ArtistRow } from "@/lib/artists/types";
import type { ResearchJob, SliceOutcome } from "@/lib/research/types";
import { buildSupportStory } from "@/lib/stories/generate/buildSupportStory";
import { orderStories } from "@/lib/stories/generate/orderStories";
import { saveStories } from "@/lib/stories/generate/saveStories";
import { storyPhotoOf } from "@/lib/stories/generate/storyPhotoOf";
import { toNewStory } from "@/lib/stories/generate/toNewStory";
import type { StoriesJobState } from "@/lib/stories/generate/types";
import { verifyStoryDrafts } from "@/lib/stories/generate/verifyStoryDrafts";
import { storyLevelOf } from "@/lib/stories/storyLevelOf";

/**
 * Slice two: check every draft against its page, copy photos (a story without one is dropped),
 * add the support story and add them to the stories of the artist, or of the track or album
 * the research was about. Nothing is ever deleted: a failed run never blanks a profile.
 *
 * @param job - The claimed job.
 * @param artist - The artist.
 * @param state - What slice one saved.
 * @returns The slice's outcome.
 */
export async function checkStoriesPhase(
  job: ResearchJob,
  artist: ArtistRow,
  state: StoriesJobState,
): Promise<SliceOutcome> {
  const target = state.research.target ?? { track: null, album: null };
  const level = storyLevelOf(target);
  const checked = orderStories(
    await verifyStoryDrafts(state.drafts, state.research.citations),
    level,
  );
  if (!checked.length) {
    await saveStories(artist.id, job.id, null);
    return { done: true, progress: "No story passed its source check; kept the existing stories" };
  }
  const photo = await storyPhotoOf(artist, artist.id);
  // In parallel: each may read its page and copy a photo, and a slow image host shouldn't cost the slice.
  const drafted = await Promise.all(
    checked.map(({ draft, page }) => toNewStory(draft, page, artist, photo)),
  );
  const stories = drafted.filter(story => story !== null);
  if (!stories.length) {
    await saveStories(artist.id, job.id, null);
    return { done: true, progress: "No checked story had a photo; kept the existing stories" };
  }
  const support = await buildSupportStory(artist, photo);
  if (support) stories.push(support);
  const added = await saveStories(artist.id, job.id, stories, target);
  const dropped = drafted.length - (stories.length - (support ? 1 : 0));
  return {
    done: true,
    progress: `Added ${added} new stories of ${stories.length} (${checked.length} checked, ${dropped} without a photo)`,
  };
}
