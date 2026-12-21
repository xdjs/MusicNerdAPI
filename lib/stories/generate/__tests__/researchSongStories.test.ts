import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  wiki: vi.fn(),
  search: vi.fn(),
  docs: vi.fn(),
  history: vi.fn(),
  passages: vi.fn(),
  choose: vi.fn(),
  sources: vi.fn(),
  captions: vi.fn(),
}));
vi.mock("../artistStorySources", () => ({ artistStorySources: m.sources }));
vi.mock("../artistInstagramSources", () => ({ artistInstagramSources: m.captions }));
vi.mock("../wikipediaSongPage", () => ({ wikipediaSongPage: m.wiki }));
vi.mock("@/lib/exa/searchExa", () => ({ searchExa: m.search }));
vi.mock("../publicStoryDocuments", () => ({ publicStoryDocuments: m.docs }));
vi.mock("../artistStoryHistory", () => ({ artistStoryHistory: m.history }));
vi.mock("../artistPassages", () => ({ artistPassages: m.passages }));
vi.mock("../selectArtistLeads", () => ({ selectArtistLeads: m.choose }));
const { researchSongStories } = await import("../researchSongStories");

const target = { track: "Remind Me to Forget", album: null };
const article = {
  url: "https://en.wikipedia.org/wiki/Remind_Me_to_Forget",
  title: "Remind Me to Forget",
  text: "A song by Kygo.",
  image: null,
};
const passage = (index: number, text: string, title = "Interview") => ({ index, title, text });

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  m.wiki.mockResolvedValue([article]);
  m.search.mockResolvedValue([article, { ...article, url: "https://example.org/kygo" }]);
  m.docs.mockImplementation(async (_: string, documents: unknown[]) => documents);
  m.history.mockResolvedValue([{ headline: "Kygo learned piano", text: "T", proof: "p1" }]);
  m.passages.mockReturnValue([]);
  m.choose.mockResolvedValue([]);
  m.sources.mockResolvedValue([]);
  m.captions.mockResolvedValue([]);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

it("reads the song's Wikipedia article and one search, and budgets only passages that name the song", async () => {
  m.passages.mockReturnValue([
    passage(1, "Kygo wrote it in a day.", "Remind Me to Forget"),
    passage(3, "Miguel sang on Remind Me to Forget in one take."),
  ]);
  m.choose.mockImplementation(async (_: string, ps: { index: number }[]) =>
    ps.map(p => ({ ...p, focus: "artist" })),
  );
  const found = await researchSongStories("a1", "Kygo", target);
  expect(m.wiki).toHaveBeenCalledWith("Remind Me to Forget", "Kygo");
  expect(m.search.mock.calls[0][0]).toContain('"Remind Me to Forget" "Kygo"');
  // The article once, though the search returned it too.
  expect(m.docs.mock.calls[0][1]).toHaveLength(2);
  // The song filter goes to the passage allocation, so the budget is spent on the song.
  const only = m.passages.mock.calls[0][4] as (title: string, text: string) => boolean;
  expect(only("Remind Me to Forget", "Kygo wrote it in a day.")).toBe(true);
  expect(only("Interview", "Miguel sang on Remind Me to Forget.")).toBe(true);
  expect(only("Interview", "Kygo grew up in Bergen.")).toBe(false);
  // What is already told about the artist is passed on, so it is not told again.
  expect(m.choose.mock.calls[0][2]).toEqual(["Kygo learned piano"]);
  expect(m.passages.mock.calls[0][3]).toEqual(new Set(["p1"]));
  expect(found).toMatchObject({ artistName: "Kygo", target, passageCount: 2 });
  expect(found.citations.map(c => c.index)).toEqual([1, 3]);
});

it("keeps four stories at most, none of them a recommendation", async () => {
  m.passages.mockReturnValue(
    [1, 2, 3, 4, 5, 6].map(n => passage(n, "Remind Me to Forget, take " + n)),
  );
  m.choose.mockImplementation(async (_: string, ps: { index: number }[]) =>
    ps.map(p => ({ ...p, focus: p.index === 2 ? "discovery" : "artist" })),
  );
  const found = await researchSongStories("a1", "Kygo", target);
  expect(found.citations.map(c => c.index)).toEqual([1, 3, 4, 5]);
});

it("carries on with one source down, and fails so it is retried when neither can be read", async () => {
  m.search.mockRejectedValue(new Error("Exa down"));
  await expect(researchSongStories("a1", "Kygo", target)).resolves.toMatchObject({
    passageCount: 0,
  });
  m.search.mockResolvedValue([{ ...article, url: "https://example.org/kygo" }]);
  m.wiki.mockRejectedValue(new Error("Wikipedia returned 429"));
  await expect(researchSongStories("a1", "Kygo", target)).resolves.toBeDefined();
  // Nothing was read at all: that is an outage, never "nothing is written about this song".
  m.search.mockRejectedValue(new Error("Exa down"));
  await expect(researchSongStories("a1", "Kygo", target)).rejects.toThrow("Exa down");
  m.wiki.mockResolvedValue([]);
  await expect(researchSongStories("a1", "Kygo", target)).rejects.toThrow("Exa down");
});

it("reads the artist's own saved sources and post captions too, each page once", async () => {
  const caption = {
    url: "https://www.instagram.com/p/abc/",
    title: "@kygo on Instagram",
    text: "c",
  };
  m.captions.mockResolvedValue([caption]);
  m.sources.mockResolvedValue([
    { ...article, url: "https://example.org/kygo" },
    { ...article, url: "https://kygo.example/about" },
  ]);
  await researchSongStories("a1", "Kygo", target);
  expect(m.sources).toHaveBeenCalledWith("a1");
  expect(m.captions).toHaveBeenCalledWith("a1");
  expect((m.docs.mock.calls[0][1] as { url: string }[]).map(d => d.url)).toEqual([
    article.url,
    "https://example.org/kygo",
    "https://kygo.example/about",
    caption.url,
  ]);
});

it("tells the selector which song the leads are for, and never reads Music Nerd's own pages", async () => {
  m.search.mockResolvedValue([
    { ...article, url: "https://musicnerd.net/artist/3e569150" },
    { ...article, url: "https://example.org/kygo" },
  ]);
  m.passages.mockReturnValue([passage(1, "Kygo wrote Remind Me to Forget in a day.")]);
  await researchSongStories("a1", "Kygo", target);
  expect((m.docs.mock.calls[0][1] as { url: string }[]).map(d => d.url)).toEqual([
    article.url,
    "https://example.org/kygo",
  ]);
  expect(m.choose.mock.calls[0][4]).toBe("Remind Me to Forget");
});

it("tells the first song stories while the leads are chosen, and never selects those passages again", async () => {
  m.passages.mockReturnValue(
    [1, 2, 3, 4, 5].map(i => passage(i, "About Remind Me to Forget " + i)),
  );
  m.choose.mockImplementation(async (_: string, ps: { index: number }[]) =>
    ps.map(p => ({ ...p, focus: "artist" })),
  );
  const first = vi.fn(async (_ps: unknown[], _ms: number, _previous: string[]) => [1, 3]);
  const found = await researchSongStories("a1", "Kygo", target, first);
  expect(first).toHaveBeenCalledTimes(1);
  expect(first.mock.calls[0][2]).toEqual(["Kygo learned piano"]);
  // Four stories at most for a song: two are told already, so two more are chosen.
  expect(found.citations.map(c => c.index)).toEqual([2, 4]);
  // A failure in the first stories is never the job's.
  first.mockRejectedValue(new Error("no time"));
  expect((await researchSongStories("a1", "Kygo", target, first)).citations).toHaveLength(4);
});
