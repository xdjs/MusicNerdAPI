import { songStoriesTold } from "@/lib/stories/generate/songStoriesTold";
import { artistStoryHistory } from "./artistStoryHistory";
import { reviewArtistBatch } from "./reviewArtistBatch";
import { currentPassages } from "./currentPassages";
import type { ArtistRow } from "@/lib/artists/types";
import type { ResearchJob, SliceOutcome } from "@/lib/research/types";
import { buildSupportStory } from "@/lib/stories/generate/buildSupportStory";
import { SONG_STORY_LIMIT } from "@/lib/stories/generate/const";
import { distinctPassage } from "@/lib/stories/generate/distinctPassage";
import type { StoryCitation } from "@/lib/stories/generate/types";
import { linkStoriesAmong } from "@/lib/stories/linkStoriesAmong";
import { orderStories } from "@/lib/stories/generate/orderStories";
import { saveStories } from "@/lib/stories/generate/saveStories";
import { storyDiagnostics } from "@/lib/stories/generate/storyDiagnostics";
import { storyPhotoOf } from "@/lib/stories/generate/storyPhotoOf";
import { toNewStory } from "@/lib/stories/generate/toNewStory";
import type { StoriesJobState } from "@/lib/stories/generate/types";
import { verifyStoryDrafts } from "@/lib/stories/generate/verifyStoryDrafts";
import { storyLevelOf } from "@/lib/stories/storyLevelOf";

/**
 * Slice two: check every draft against its page, copy photos (a story without one is dropped),
 * add the support story and add them to the stories of the artist, or of the track or album
 * the research was about. Nothing is ever deleted: a failed run never blanks a profile.
 * Then links the artist's stories among the other artists credited on the song that asked.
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
  const outcome = await checkAndSave(job, artist, state);
  // A story that names another artist on the song becomes theirs too. The job has already
  // finished, so a failed link never fails it; the next play of the song links it.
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
  const verified = await verifyStoryDrafts(eligible, pages, audit.reject);
  // Passage research: an artist's stories, or a song's (`researchSongStories`).
  const modern = state.research.passageCount !== undefined && verified.length > 0;
  const candidates = modern
    ? await reviewArtistBatch(
        state.research.artistName,
        verified,
        // What the artist's songs and albums already tell is told.
        [
          ...(await artistStoryHistory(artist.id)),
          // A song's run reads them too: its own first stories are saved before this check.
          ...(await songStoriesTold(artist.id)),
        ],
        audit.reject,
      )
    : verified;
  // A song job keeps every distinct story about the song, not the three-story packet.
  const pagesKept: StoryCitation[] = [];
  const checked =
    modern && level === "track"
      ? candidates
          .filter(entry => {
            if (!distinctPassage(entry.page, pagesKept)) return false;
            pagesKept.push(entry.page);
            return true;
          })
          .slice(0, SONG_STORY_LIMIT)
      : orderStories(candidates, level);
  for (const entry of candidates) {
    if (checked.includes(entry)) continue;
    const repeated = checked.some(c => c.page.url === entry.page.url);
    audit.reject(entry.draft, repeated ? "duplicate_source" : "not_selected");
  }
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
