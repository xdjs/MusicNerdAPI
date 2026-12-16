import type { SocialPostRow } from "@/lib/instagram/types";
import { shortCodeFromUrl } from "@/lib/questions/shortCodeFromUrl";
import { slug } from "@/lib/questions/slug";
import { deriveSocialSignals } from "@/lib/socialSignals/deriveSocialSignals";
import { reelAudioKey } from "./reelAudioKey";

/**
 * The question keys an artist's posts can produce, each with the post it came
 * from. Keys are rebuilt the way they were made, never parsed.
 *
 * @param posts - Every stored post.
 * @param handle - The artist's Instagram handle.
 * @param name - The artist's name.
 * @returns Key and post url pairs; the first pair for a key is the right one.
 */
export function signalKeyUrls(
  posts: SocialPostRow[],
  handle: string,
  name: string,
): [string, string][] {
  const signals = deriveSocialSignals(posts, handle, name);
  return [
    ...posts
      .filter(p => p.platform === "instagram" && p.isOwnPost && p.transcript?.trim())
      .sort((a, b) => b.postedAt.localeCompare(a.postedAt))
      .map((p): [string, string] => [reelAudioKey(p.url), p.url]),
    ...signals.standoutPosts.map((s): [string, string] => [
      `social_standout_${shortCodeFromUrl(s.url)}`,
      s.url,
    ]),
    ...signals.collaborators.map((c): [string, string] => [
      `social_collaborator_${slug(c.handle)}`,
      c.evidenceUrls[0],
    ]),
    ...signals.musicReferences.map((m): [string, string] => [
      `social_music_${slug(m.title)}_${slug(m.artist)}`,
      m.evidenceUrls[0],
    ]),
    ...signals.themes.map((t): [string, string] => [
      `social_theme_${t.kind}_${slug(t.term)}`,
      t.evidenceUrls[0],
    ]),
  ];
}
