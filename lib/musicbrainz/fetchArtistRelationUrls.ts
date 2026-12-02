import { activeRelations } from "@/lib/musicbrainz/activeRelations";
import { counterpartTimeout } from "@/lib/musicbrainz/counterpartTimeout";
import { requestMusicBrainz } from "@/lib/musicbrainz/requestMusicBrainz";
import { sinceLastCall } from "@/lib/musicbrainz/sinceLastCall";

/**
 * Every URL a MusicBrainz artist currently links to, within the lookup's budget.
 * Any relation that isn't a well-formed URL makes the whole answer unusable.
 *
 * @param musicbrainzId - The artist.
 * @param deadline - When the lookup's budget runs out (epoch ms).
 * @returns The URLs, or null.
 */
export async function fetchArtistRelationUrls(
  musicbrainzId: string,
  deadline: number,
): Promise<string[] | null> {
  if (!(await sinceLastCall(deadline))) return null;
  const params = new URLSearchParams({ inc: "url-rels", fmt: "json" });
  const result = await requestMusicBrainz(
    `/artist/${musicbrainzId}?${params.toString()}`,
    counterpartTimeout(deadline),
  );
  const detail = result.status === "ok" ? result.data : null;
  if (detail?.id !== musicbrainzId) return null;
  const relations = activeRelations(detail);
  if (relations.status === "invalid") return null;

  const urls: string[] = [];
  for (const relation of relations.relations) {
    const url = relation.url;
    const resource =
      url && typeof url === "object" && !Array.isArray(url)
        ? (url as Record<string, unknown>).resource
        : undefined;
    if (relation["target-type"] !== "url" || typeof resource !== "string") return null;
    try {
      new URL(resource);
    } catch {
      return null;
    }
    urls.push(resource);
  }
  return urls;
}
