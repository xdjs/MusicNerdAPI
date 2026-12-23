import { selectVerifiedStories } from "./selectVerifiedStories";
import { songStoriesTold } from "@/lib/stories/generate/songStoriesTold";
import { artistStoryHistory } from "./artistStoryHistory";
import { reviewArtistBatch } from "./reviewArtistBatch";
import { currentPassages } from "./currentPassages";
import type { ArtistRow } from "@/lib/artists/types";
import type { ResearchJob, SliceOutcome } from "@/lib/research/types";
import { buildSupportStory } from "@/lib/stories/generate/buildSupportStory";
import { linkStoriesAmong } from "@/lib/stories/linkStoriesAmong";
import { saveStories } from "@/lib/stories/generate/saveStories";
import { storyDiagnostics } from "@/lib/stories/generate/storyDiagnostics";
import { storyPhotoOf } from "@/lib/stories/generate/storyPhotoOf";
import { toNewStory } from "@/lib/stories/generate/toNewStory";
import type { StoriesJobState } from "@/lib/stories/generate/types";
import { verifyStoryDrafts } from "@/lib/stories/generate/verifyStoryDrafts";
import { storyLevelOf } from "@/lib/stories/storyLevelOf";

/**
 * Check drafts against current evidence, keep eligible stories and link credited artists.
 * A failed run leaves existing stories in place.
 */
export async function checkStoriesPhase(
  job: ResearchJob,
  artist: ArtistRow,
  state: StoriesJobState,
): Promise<SliceOutcome> {
  const outcome = await checkAndSave(job, artist, state);
  // A failed link is retried at the next play. The job already finished.
  const credits = state.credits ?? [];
  if (credits.length)
    await linkStoriesAmong([artist.id, ...credits]).catch(e =>
      console.warn("[stories] link failed:", e),
    );
  return outcome;
}

async function checkAndSave(
  job: ResearchJob,
  artist: ArtistRow,
  state: StoriesJobState,
): Promise<SliceOutcome> {
  const target = state.research.target ?? { track: null, album: null };
  const level = storyLevelOf(target);
  const audit = storyDiagnostics(state.drafts, state.storyDiagnostics);
  const pages = await currentPassages(artist.id, state.research.citations);
  const eligible = state.drafts.filter(draft => {
    if (pages.some(p => p.index === draft.citIndex)) return true;
    const hadPage = state.research.citations.some(p => p.index === draft.citIndex);
    audit.reject(draft, hadPage ? "source_changed" : "missing_citation");
    return false;
  });
  const song = target.track
    ? { artist: state.research.artistName, title: target.track }
    : undefined;
  const verified = await verifyStoryDrafts(eligible, pages, audit.reject, song);
  const modern = state.research.passageCount !== undefined && verified.length > 0;
  const candidates = modern
    ? await reviewArtistBatch(
        state.research.artistName,
        verified,
        [
          ...(await artistStoryHistory(artist.id)),
          // A song's run reads them too: its own first stories are saved before this check.
          ...(await songStoriesTold(artist.id)),
        ],
        audit.reject,
      )
    : verified;
  const checked = selectVerifiedStories(candidates, level, modern, audit.reject);
  if (!checked.length) {
    await saveStories(artist.id, job.id, null, target, audit);
    return { done: true, progress: "No story passed its source check; kept the existing stories" };
  }
  const artistPhoto = storyPhotoOf(artist, artist.id);
  const photos = new Map<string, Promise<string | null>>();
  const [photo, drafted] = await Promise.all([
    artistPhoto,
    Promise.all(
      checked.map(({ draft, page }) => toNewStory(draft, page, artist, artistPhoto, photos)),
    ),
  ]);
  drafted.forEach((story, i) => {
    if (modern && story) story.independent = true;
    audit.photo(checked[i].draft, story);
  });
  const stories = drafted.filter(story => story !== null);
  if (!stories.length) {
    await saveStories(artist.id, job.id, null, target, audit);
    return { done: true, progress: "No checked story had a photo; kept the existing stories" };
  }
  const support = await buildSupportStory(artist, photo);
  if (support) stories.push(support);
  const added = await saveStories(artist.id, job.id, stories, target, audit);
  const dropped = drafted.length - (stories.length - (support ? 1 : 0));
  return {
    done: true,
    progress: `Added ${added} new stories of ${stories.length} (${checked.length} checked, ${dropped} without a photo)`,
  };
}
