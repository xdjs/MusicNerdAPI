import { artistRelationIds } from "@/lib/musicbrainz/artistRelationIds";
import { counterpartTimeout } from "@/lib/musicbrainz/counterpartTimeout";
import { requestMusicBrainz } from "@/lib/musicbrainz/requestMusicBrainz";
import { sinceLastCall } from "@/lib/musicbrainz/sinceLastCall";

/**
 * The MusicBrainz artists a URL belongs to, within the lookup's budget.
 *
 * @param resource - The URL.
 * @param deadline - When the lookup's budget runs out (epoch ms).
 * @returns The artist ids, or null when the budget ran out or the answer was unusable.
 */
export async function fetchUrlOwners(
  resource: string,
  deadline: number,
): Promise<Set<string> | null> {
  if (!(await sinceLastCall(deadline))) return null;
  const params = new URLSearchParams({ resource, inc: "artist-rels", fmt: "json" });
  const result = await requestMusicBrainz(
    `/url?${params.toString()}`,
    counterpartTimeout(deadline),
  );
  if (result.status !== "ok") return null;
  const ids = artistRelationIds(result.data);
  return ids.status === "ok" ? ids.ids : null;
}
