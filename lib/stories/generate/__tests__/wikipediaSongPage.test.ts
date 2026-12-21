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

it("returns the article that names both the song and the artist", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(search("Remind Me (Röyksopp song)", "Remind Me to Forget"))
    .mockResolvedValueOnce(page("Remind Me (Röyksopp song)", "A song by Röyksopp."))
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
  const asked = new URL(fetch.mock.calls[0][0]);
  expect(asked.origin + asked.pathname).toBe("https://en.wikipedia.org/w/api.php");
  expect(asked.searchParams.get("srsearch")).toBe('"Remind Me to Forget" Kygo song');
});

it("returns nothing for another artist's song of the same title, no article, or a failure", async () => {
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
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 503 })));
  expect(await wikipediaSongPage("Remind Me to Forget", "Kygo")).toEqual([]);
});
