import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  wiki: vi.fn(),
  search: vi.fn(),
  docs: vi.fn(),
  history: vi.fn(),
  passages: vi.fn(),
  choose: vi.fn(),
}));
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
});

it("reads the song's Wikipedia article first and one search, and keeps only passages that name the song", async () => {
  m.passages.mockReturnValue([
    passage(1, "Kygo wrote it in a day.", "Remind Me to Forget"),
    passage(2, "Kygo grew up in Bergen."),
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
  expect(m.choose.mock.calls[0][1].map((p: { index: number }) => p.index)).toEqual([1, 3]);
  // What is already told about the artist is passed on, so it is not told again.
  expect(m.choose.mock.calls[0][2]).toEqual(["Kygo learned piano"]);
  expect(m.passages.mock.calls[0][3]).toEqual(new Set(["p1"]));
  expect(found).toMatchObject({ artistName: "Kygo", target, passageCount: 2 });
  expect(found.citations.map(c => c.index)).toEqual([1, 3]);
});

it("keeps four stories at most, none of them a recommendation, and survives a failed search", async () => {
  m.search.mockRejectedValue(new Error("down"));
  m.passages.mockReturnValue(
    [1, 2, 3, 4, 5, 6].map(n => passage(n, "Remind Me to Forget, take " + n)),
  );
  m.choose.mockImplementation(async (_: string, ps: { index: number }[]) =>
    ps.map(p => ({ ...p, focus: p.index === 2 ? "discovery" : "artist" })),
  );
  const found = await researchSongStories("a1", "Kygo", target);
  expect(found.citations.map(c => c.index)).toEqual([1, 3, 4, 5]);
  m.passages.mockReturnValue([]);
  m.choose.mockResolvedValue([]);
  expect(await researchSongStories("a1", "Kygo", target)).toMatchObject({
    citations: [],
    passageCount: 0,
  });
});
