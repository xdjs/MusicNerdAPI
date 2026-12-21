import { z } from "zod";
import type { ExaPage } from "@/lib/exa/types";
import { namesArtist } from "@/lib/stories/generate/namesArtist";

const API = "https://en.wikipedia.org/w/api.php";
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

/**
 * Wikipedia's article about a song, when it has one (Pete, 2026-12-21: a listener found the
 * article for a song the research had nothing on). The article must name both the song and
 * the artist, so a namesake or another artist's song of the same title is never used.
 *
 * @param track - The song's title.
 * @param artistName - The artist.
 * @returns The article as a page to cut passages from; none when there is no such article.
 */
export async function wikipediaSongPage(track: string, artistName: string): Promise<ExaPage[]> {
  const get = async (params: Record<string, string>) => {
    const query = new URLSearchParams({ format: "json", formatversion: "2", ...params });
    const res = await fetch(`${API}?${query}`, {
      headers: { "user-agent": "stories-research/1.0" },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) throw new Error(`Wikipedia returned ${res.status}`);
    return res.json() as Promise<unknown>;
  };
  try {
    const found = searchSchema.safeParse(
      await get({
        action: "query",
        list: "search",
        srsearch: `"${track}" ${artistName} song`,
        srlimit: "3",
      }),
    );
    if (!found.success) return [];
    for (const { title } of found.data.query.search) {
      const page = pageSchema.safeParse(
        await get({
          action: "query",
          prop: "extracts|info",
          inprop: "url",
          explaintext: "1",
          titles: title,
        }),
      ).data?.query.pages[0];
      const text = page?.extract?.trim();
      if (!page || !text) continue;
      const whole = `${page.title}\n${text}`;
      if (!namesArtist(page.title, track) || !namesArtist(whole, artistName)) continue;
      return [{ url: page.fullurl, title: page.title, text, image: null }];
    }
    return [];
  } catch (e) {
    console.warn("[wikipediaSongPage] unavailable:", e);
    return [];
  }
}
