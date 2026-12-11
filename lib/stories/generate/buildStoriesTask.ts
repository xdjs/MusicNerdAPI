import { buildStoryFocus } from "@/lib/stories/generate/buildStoryFocus";
import { STORIES_PER_KIND } from "@/lib/stories/generate/const";
import { CURIOUS_ARTIST_FOCUS } from "@/lib/stories/generate/curiousVoice";
import type { StoryTarget } from "@/lib/stories/types";

/**
 * The writer's TASK. For the artist: up to two "artist" and two "discovery" stories. For a track or
 * album, Music Nerd TV's shape for a song (Sweetman, 2026-12-10): one "artist" story, one "track" or
 * "album" story (or, with nothing on it, a second "artist" story: TV's "context" nugget) and one
 * "discovery" story; up to two of each as spares for the source check (`orderSongStories` keeps one).
 *
 * @param artistName - The artist.
 * @param target - The track and album, if the stories are about one.
 * @returns The TASK block, with the focus of each kind but discovery.
 */
export function buildStoriesTask(artistName: string, target: StoryTarget | undefined): string {
  const a = artistName;
  const { subject, focus } = buildStoryFocus(a, target);
  const level = target?.track ? "track" : target?.album ? "album" : null;
  if (!level)
    return `TASK: Write ${STORIES_PER_KIND} "artist" stories and ${STORIES_PER_KIND} "discovery" stories. Write fewer of a kind only when the research cannot support another; every story you write must be supported by its own [CIT N], in full.
"artist" focus: ${focus}`;
  return `TASK: Write 1 "artist" story about ${a}, 1 "${level}" story about ${subject}, and 1 "discovery" story. If the research has nothing verifiable about ${subject}, write a second "artist" story instead, on a different chapter of ${a}'s career than the first; never describe the ${level}'s sound or mood without a source. You may write up to ${STORIES_PER_KIND} of each as spares; every story must be supported by its own [CIT N], in full.
"artist" focus: ${CURIOUS_ARTIST_FOCUS}
"${level}" focus: ${focus}`;
}
