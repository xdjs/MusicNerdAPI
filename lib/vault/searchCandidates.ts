import { searchEditorialCandidates } from "@/lib/search/searchEditorialCandidates";
import { parseMusicDestination } from "@/lib/musicLinks/parseMusicDestination";
import { webSearch } from "@/lib/search/webSearch";
import { inferTypeFromUrl } from "@/lib/sources/inferTypeFromUrl";
import { normalizeLoreDiscoveryUrl } from "@/lib/sources/normalizeLoreDiscoveryUrl";
import { TAVILY_RESULTS_PER_QUERY } from "@/lib/vault/const";
import { planArtistResearchQueries } from "@/lib/vault/planArtistResearchQueries";
import type { DiscoveryResult, SearchRun } from "@/lib/vault/types";

/**
 * Runs the source search's queries and dedupes what comes back. A homepage
 * MusicBrainz named goes in first, so it survives the dedupe: it's the hub
 * that lists the artist's real accounts, and search doesn't always return it.
 * Each result is typed by its URL, which cannot be invented. Missing-channel
 * fallback is separate and runs only after these sources have been verified.
 *
 * @param run - The run, for the name and whether it must complete.
 * @param homepage - The homepage MusicBrainz named, or null.
 * @returns The candidates, one per normalized URL. Throws on a failed search for a durable run.
 */
export async function searchCandidates(
  run: SearchRun,
  homepage: string | null,
  releases: string[] = [],
): Promise<DiscoveryResult[]> {
  const plan = planArtistResearchQueries({
    name: run.artistName,
    releases,
    handles: [run.artist.instagram, run.artist.x, run.artist.tiktok].map(v =>
      typeof v === "string" ? v : null,
    ),
  });
  const perQuery = await Promise.all(
    plan.map(async ({ query, lane }) => {
      if (lane === "editorial") {
        const editorial = await searchEditorialCandidates(query);
        if (editorial?.length) return editorial;
      }
      return webSearch(query, {
        maxResults: TAVILY_RESULTS_PER_QUERY,
        ...(run.requireComplete ? { throwOnError: true } : {}),
      });
    }),
  );
  const seeded = homepage ? [{ url: homepage, title: run.artistName, snippet: "" }] : [];
  if (homepage) {
    console.log(
      `[vaultWebSearch] Seeding MusicBrainz homepage into discovery: ${homepage.slice(0, 70)}`,
    );
  }
  // A MusicBrainz homepage is an untrusted candidate, not an approved identity.
  const homepageKey =
    homepage && !parseMusicDestination(homepage) ? normalizeLoreDiscoveryUrl(homepage) : null;
  const byUrl = new Map<string, DiscoveryResult>();
  const interleaved = Array.from(
    { length: Math.max(0, ...perQuery.map(hits => hits.length)) },
    (_, rank) => perQuery.flatMap(hits => (hits[rank] ? [hits[rank]] : [])),
  ).flat();
  for (const hit of [...seeded, ...interleaved]) {
    if (!hit.url || !hit.title) continue;
    const key = normalizeLoreDiscoveryUrl(hit.url);
    if (byUrl.has(key)) continue;
    byUrl.set(key, {
      url: hit.url,
      title: hit.title,
      snippet: hit.snippet ?? "",
      type: key === homepageKey ? "website" : inferTypeFromUrl(hit.url),
    });
  }
  return [...byUrl.values()];
}
