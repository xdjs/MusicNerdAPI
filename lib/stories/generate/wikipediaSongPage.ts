import { z } from "zod";
import type { ExaPage } from "@/lib/exa/types";
import { namesArtist } from "@/lib/stories/generate/namesArtist";

const API = "https://en.wikipedia.org/w/api.php";
/** Wikimedia asks every client to say who it is and where to reach its operator. */
const USER_AGENT = "MusicNerdAPI/1.0 (https://musicnerd.net)";
const searchSchema = z.object({
  query: z.object({ search: z.array(z.object({ title: z.string().min(1) })) }),
});
const pageSchema = z.object({
  query: z.object({
    pages: z.array(
      z.object({ title: z.string().min(1), extract: z.string().optional(), fullurl: z.url() }),
    ),
  }),
});
/** An article about something else that shares the title: the album, the film, the band. */
const OTHER_WORK =
  /\((?:[^)]*\s)?(?:album|EP|film|soundtrack|video|band|musical|TV series|discography)\)$/i;
const SONG_ARTICLE = /\((?:[^)]*\s)?song\)$/i;

/**
 * Wikipedia's article about a song, when it has one (Pete, 2026-12-21: a listener found the
 * article for a song the research had nothing on). The article's title must name the song,
 * it must describe a song or single, and it must name the artist, so the album of the same
 * name, a namesake or another artist's song is never used. One request at a time, with an
 * identifying user agent, as Wikimedia's API etiquette asks.
 *
 * @param track - The song's title.
 * @param artistName - The artist.
 * @returns The article as a page to cut passages from; none when there is no such article.
 *   Throws when Wikipedia can't be read, so an outage is never taken for "no article".
 */
export async function wikipediaSongPage(track: string, artistName: string): Promise<ExaPage[]> {
  const get = async (params: Record<string, string>) => {
    const query = new URLSearchParams({ format: "json", formatversion: "2", ...params });
    const res = await fetch(`${API}?${query}`, {
      headers: { "user-agent": USER_AGENT },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) throw new Error(`Wikipedia returned ${res.status}`);
    return res.json() as Promise<unknown>;
  };
  const found = searchSchema.parse(
    await get({
      action: "query",
      list: "search",
      srsearch: `"${track}" ${artistName} song`,
      srlimit: "5",
    }),
  );
  // An article titled "... (song)" first, then the others, and never another kind of work.
  const titles = found.query.search
    .map(result => result.title)
    .filter(title => namesArtist(title, track) && !OTHER_WORK.test(title))
    .sort((a, b) => Number(SONG_ARTICLE.test(b)) - Number(SONG_ARTICLE.test(a)))
    .slice(0, 2);
  for (const title of titles) {
    const page = pageSchema.parse(
      await get({
        action: "query",
        prop: "extracts|info",
        inprop: "url",
        explaintext: "1",
        titles: title,
      }),
    ).query.pages[0];
    const text = page?.extract?.trim();
    if (!page || !text) continue;
    const opening = text.slice(0, 400);
    if (!/\b(?:song|single)\b/i.test(opening) || !namesArtist(text, artistName)) continue;
    return [{ url: page.fullurl, title: page.title, text, image: null }];
  }
  return [];
}
