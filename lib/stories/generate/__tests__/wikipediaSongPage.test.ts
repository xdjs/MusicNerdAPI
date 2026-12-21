import { afterEach, expect, it, vi } from "vitest";
import { wikipediaSongPage } from "../wikipediaSongPage";

afterEach(() => vi.unstubAllGlobals());
const search = (...titles: string[]) =>
  Response.json({ query: { search: titles.map(title => ({ title })) } });
const page = (title: string, extract: string) =>
  Response.json({
    query: {
      pages: [{ title, extract, fullurl: "https://en.wikipedia.org/wiki/" + encodeURI(title) }],
    },
  });

it("returns the article about the song, read one request at a time with an identifying user agent", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(search("Kygo discography", "Remind Me to Forget", "Stranger Things"))
    .mockResolvedValueOnce(
      page("Remind Me to Forget", "A song by Norwegian DJ Kygo and American singer Miguel."),
    );
  vi.stubGlobal("fetch", fetch);
  expect(await wikipediaSongPage("Remind Me to Forget", "Kygo")).toEqual([
    {
      url: "https://en.wikipedia.org/wiki/Remind%20Me%20to%20Forget",
      title: "Remind Me to Forget",
      text: "A song by Norwegian DJ Kygo and American singer Miguel.",
      image: null,
    },
  ]);
  expect(fetch).toHaveBeenCalledTimes(2);
  const asked = new URL(fetch.mock.calls[0][0]);
  expect(asked.origin + asked.pathname).toBe("https://en.wikipedia.org/w/api.php");
  expect(asked.searchParams.get("srsearch")).toBe('"Remind Me to Forget" Kygo song');
  expect(fetch.mock.calls[0][1].headers["user-agent"]).toMatch(/^MusicNerdAPI\/\d.*https:\/\//);
});

it("takes the song's article over the album of the same name", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(search("Thriller (album)", "Thriller (song)", "Thriller (film)"))
    .mockResolvedValueOnce(page("Thriller (song)", "A song by Michael Jackson, the title track."));
  vi.stubGlobal("fetch", fetch);
  const [found] = await wikipediaSongPage("Thriller", "Michael Jackson");
  expect(found.title).toBe("Thriller (song)");
  expect(fetch).toHaveBeenCalledTimes(2);
  // An untitled-kind article that is really the album is refused by its opening.
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(search("Lemonade"))
      .mockResolvedValueOnce(page("Lemonade", "The sixth studio album by Beyoncé.")),
  );
  expect(await wikipediaSongPage("Lemonade", "Beyoncé")).toEqual([]);
});

it("returns nothing for another artist's song or no article, and throws when Wikipedia can't be read", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(search("Remind Me to Forget"))
      .mockResolvedValueOnce(page("Remind Me to Forget", "A song by someone else entirely.")),
  );
  expect(await wikipediaSongPage("Remind Me to Forget", "Kygo")).toEqual([]);
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(search()));
  expect(await wikipediaSongPage("Remind Me to Forget", "Kygo")).toEqual([]);
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 429 })));
  await expect(wikipediaSongPage("Remind Me to Forget", "Kygo")).rejects.toThrow("429");
});
