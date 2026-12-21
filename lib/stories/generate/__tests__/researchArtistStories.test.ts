import { beforeEach, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
import { researchArtistStories } from "../researchArtistStories";
const m = vi.hoisted(() => ({
  saved: vi.fn(),
  captions: vi.fn(),
  search: vi.fn(),
  choose: vi.fn(),
  history: vi.fn(),
}));
vi.mock("../artistStorySources", () => ({ artistStorySources: m.saved }));
vi.mock("../artistInstagramSources", () => ({ artistInstagramSources: m.captions }));
vi.mock("../publicStoryDocuments", () => ({
  publicStoryDocuments: async (_: string, docs: unknown) => docs,
}));
vi.mock("@/lib/exa/searchExa", () => ({ searchExa: m.search }));
vi.mock("../artistStoryHistory", () => ({ artistStoryHistory: m.history }));
const songs = vi.hoisted(() => vi.fn().mockResolvedValue([]));
vi.mock("../songStoriesTold", () => ({ songStoriesTold: songs }));
vi.mock("../selectArtistLeads", () => ({ selectArtistLeads: m.choose }));
const page = (id: number) => ({
  title: "Low",
  text: "Low recorded a song in a booth by the tracks at station number " + id,
  url: "https://example.org/" + id,
  image: null,
});
beforeEach(() => {
  vi.clearAllMocks();
  m.saved.mockResolvedValue([]);
  m.captions.mockResolvedValue([]);
  m.search.mockResolvedValue([]);
  m.history.mockResolvedValue([]);
  m.choose.mockImplementation((_: string, ps: unknown[]) => ps.slice(0, 1));
});

it("uses approved material without a Lore summary or a paid call when there is enough", async () => {
  m.saved.mockResolvedValue([1, 2, 3, 4].map(page));
  const found = await researchArtistStories("a1", "Low");
  expect(m.search).not.toHaveBeenCalled();
  expect(found.lore).toBe("");
  expect(found.passageCount).toBe(4);
  expect(found.citations).toHaveLength(1);
});

it("supplements scarce evidence with one full-text search and keeps eligible results", async () => {
  m.search.mockResolvedValue([
    page(1),
    {
      ...page(2),
      title: "Other",
      text: "Other made this recording in a different room in the same city.",
    },
  ]);
  const found = await researchArtistStories("a1", "Low");
  expect(m.search).toHaveBeenCalledTimes(1);
  expect(m.search.mock.calls[0][2]).toBeGreaterThan(10000);
  expect(found.passageCount).toBe(1);
  expect(found.citations[0].url).toBe(page(1).url);
});

it("gives selection unused search time while reserving two writer waves", async () => {
  const start = Date.now();
  const now = vi.spyOn(Date, "now").mockReturnValue(start);
  try {
    m.saved.mockResolvedValue([1, 2, 3, 4].map(page));
    await researchArtistStories("a1", "Low");
    expect(m.choose.mock.calls[0][3]).toBe(26000);
    m.saved.mockResolvedValue([]);
    m.search.mockImplementationOnce(async () => {
      now.mockReturnValue(start + 15000);
      return [page(1)];
    });
    await researchArtistStories("a1", "Low");
    expect(m.choose.mock.calls[1][3]).toBe(14000);
  } finally {
    now.mockRestore();
  }
});

const caption = (id: number) => {
  const text = `I wrote verse ${id} in 2019 in my kitchen and recorded it on a borrowed tape deck.`;
  return {
    url: `https://www.instagram.com/p/Code${id}/`,
    title: "@low on Instagram",
    image: null,
    text,
    instagram: {
      postId: String(id),
      handle: "low",
      postedAt: "2024-05-01T12:00:00.000000Z",
      revision: createHash("sha256").update(text).digest("hex"),
    },
  };
};

it("reads the artist's own captions beside approved sources, for this artist only", async () => {
  m.saved.mockResolvedValue([1, 2, 3, 4].map(page));
  m.captions.mockResolvedValue([1, 2].map(caption));
  const found = await researchArtistStories("a1", "Low");
  expect(m.captions).toHaveBeenCalledWith("a1");
  expect(found.passageCount).toBe(6);
  const offered = m.choose.mock.calls[0][1] as { origin: { instagram?: unknown } }[];
  expect(offered.filter(p => p.origin.instagram)).toHaveLength(2);
  expect(m.search).not.toHaveBeenCalled();
});

it("still searches for articles when captions are the only saved material", async () => {
  m.captions.mockResolvedValue([1, 2, 3, 4, 5, 6].map(caption));
  m.search.mockResolvedValue([page(1)]);
  const found = await researchArtistStories("a1", "Low");
  expect(m.search).toHaveBeenCalledTimes(1);
  expect(found.passageCount).toBe(7);
});

it("tells the first stories while leads are chosen, and never selects those passages again", async () => {
  m.saved.mockResolvedValue([1, 2, 3, 4].map(page));
  m.choose.mockImplementation((_: string, ps: unknown[]) => ps.slice(0, 3));
  const first = vi.fn(async (ps: { index: number }[], _ms: number) => [ps[0].index, ps[2].index]);
  const found = await researchArtistStories("a1", "Low", first);
  expect(first).toHaveBeenCalledTimes(1);
  expect(first.mock.calls[0][1]).toBe(m.choose.mock.calls[0][3]);
  expect(found.citations.map(c => c.index)).toEqual([2]);
});

it("skips the first story for an artist who already has stories, and survives its failure", async () => {
  m.saved.mockResolvedValue([1, 2, 3, 4].map(page));
  m.history.mockResolvedValue([{ headline: "H", text: "T" }]);
  const first = vi.fn();
  await researchArtistStories("a1", "Low", first);
  expect(first).not.toHaveBeenCalled();
  // A story linked from another artist is told, but this artist still has none of their own.
  m.history.mockResolvedValue([{ headline: "H", text: "T", linked: true }]);
  first.mockResolvedValue([]);
  await researchArtistStories("a1", "Low", first);
  expect(first).toHaveBeenCalledTimes(1);
  expect(m.choose.mock.calls.at(-1)?.[2]).toEqual(["H"]);
  m.history.mockResolvedValue([]);
  first.mockRejectedValue(new Error("down"));
  expect((await researchArtistStories("a1", "Low", first)).citations).toHaveLength(1);
});

it("counts what the artist's songs already tell as told, for the selection and the first stories", async () => {
  m.saved.mockResolvedValue([1, 2, 3, 4].map(page));
  m.history.mockResolvedValue([{ headline: "Low moved to Duluth", text: "T" }]);
  songs.mockResolvedValue([{ headline: "Low erased the first take of Lullaby", text: "T" }]);
  m.choose.mockResolvedValue([]);
  await researchArtistStories("a1", "Low");
  expect(songs).toHaveBeenCalledWith("a1");
  expect(m.choose.mock.calls[0][2]).toEqual([
    "Low moved to Duluth",
    "Low erased the first take of Lullaby",
  ]);
  // An artist with only song stories still has none of their own: the first stories are told,
  // and told what the songs already say.
  m.history.mockResolvedValue([]);
  const first = vi.fn(async (_ps: unknown[], _ms: number, _previous: string[]) => [] as number[]);
  await researchArtistStories("a1", "Low", first);
  expect(first.mock.calls[0][2]).toEqual(["Low erased the first take of Lullaby"]);
});
