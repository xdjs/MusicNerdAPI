import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  documents: vi.fn(),
  history: vi.fn(),
  songs: vi.fn(),
  leftover: vi.fn(),
  select: vi.fn(),
  write: vi.fn(),
  verify: vi.fn(),
  review: vi.fn(),
  sources: vi.fn(),
  captions: vi.fn(),
  search: vi.fn(),
}));
vi.mock("@/lib/stories/generate/reviewArtistBatch", () => ({ reviewArtistBatch: m.review }));
vi.mock("@/lib/stories/generate/artistStorySources", () => ({ artistStorySources: m.sources }));
vi.mock("@/lib/stories/generate/artistInstagramSources", () => ({
  artistInstagramSources: m.captions,
}));
vi.mock("@/lib/exa/searchExa", () => ({ searchExa: m.search }));
vi.mock("@/lib/stories/generate/songResearchDocuments", () => ({
  songResearchDocuments: m.documents,
}));
vi.mock("@/lib/stories/generate/artistStoryHistory", () => ({ artistStoryHistory: m.history }));
vi.mock("@/lib/stories/generate/songStoriesTold", () => ({ songStoriesTold: m.songs }));
vi.mock("@/lib/stories/generate/songLeftoverPassages", () => ({
  songLeftoverPassages: m.leftover,
}));
vi.mock("@/lib/stories/generate/selectArtistLeads", () => ({ selectArtistLeads: m.select }));
vi.mock("@/lib/stories/generate/writeArtistPassage", () => ({ writeArtistPassage: m.write }));
vi.mock("@/lib/stories/generate/verifyStoryDrafts", () => ({ verifyStoryDrafts: m.verify }));
const { runSongHandoff } = await import("../runSongHandoff");

const input = { key: "low-lullaby", artistId: "a1", artistName: "Low", track: "Lullaby" };
const passage = (index: number) => ({
  index,
  url: "https://example.org/" + index,
  title: "Interview",
  image: null,
  text: "x".repeat(100),
  focus: "artist" as const,
});
const draft = (citIndex: number, headline: string) => ({
  kind: "artist" as const,
  citIndex,
  headline,
  text: "More about it.",
  recommendedArtist: null,
});

const page = (n: number, chars: number) => ({
  url: "https://example.org/" + n,
  title: "T",
  image: null,
  text: "y".repeat(chars),
});

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  // The song's research read three pages; the artist's own run reaches the second and third.
  m.documents.mockResolvedValue([page(1, 900), page(2, 400), page(3, 300)]);
  m.sources.mockResolvedValue([page(2, 400)]);
  m.captions.mockResolvedValue([]);
  m.search.mockResolvedValue([page(3, 300), page(9, 100)]);
  m.history.mockResolvedValue([
    { headline: "Low borrowed a church organ for a week", text: "T", proof: "p1" },
  ]);
  m.songs.mockResolvedValue([]);
  m.verify.mockImplementation(async (drafts: { citIndex: number }[], pages: { index: number }[]) =>
    drafts.map(d => ({ draft: d, page: pages.find(p => p.index === d.citIndex) })),
  );
  m.review.mockImplementation(async (_: string, items: unknown[]) => items);
});

it("counts what was set aside and keeps only new, checked stories that are not the song's own", async () => {
  m.select.mockResolvedValue([passage(1), passage(2), passage(3), passage(4)]);
  m.write
    .mockResolvedValueOnce(draft(1, "Low recorded a single in a bus shelter in Duluth"))
    .mockResolvedValueOnce(draft(2, "Low borrowed a church organ for one week"))
    .mockResolvedValueOnce(draft(3, "Low wrote Lullaby on a borrowed tape recorder"))
    .mockRejectedValueOnce(new Error("timeout"));
  m.leftover.mockReturnValueOnce([passage(1), passage(2), passage(3), passage(4)]);
  m.leftover.mockReturnValueOnce([passage(7)]);
  const result = await runSongHandoff(input);
  // Only the page the artist's own run never reads is handed over.
  expect(m.search).toHaveBeenCalledWith(
    '"Low" musician interview profile recording stories collaborators',
    10,
    48000,
  );
  expect(m.leftover.mock.calls[0]).toEqual(["Low", [page(1, 900)], "Lullaby", new Set(["p1"])]);
  // The artist's rules choose: no song is passed to the selection or the writer.
  expect(m.select.mock.calls[0][4]).toBeUndefined();
  expect(m.write.mock.calls[0][3]).toBeUndefined();
  expect(result).toMatchObject({
    pages: 3,
    songOnlyPages: 1,
    reachedAnyway: 1,
    leftover: 4,
    leftoverChars: 400,
    leads: 4,
    written: 3,
    repeats: 2,
    checked: 1,
  });
  // The editor sees what passed the source check, with what is already told.
  expect(m.review.mock.calls[0].slice(0, 3)).toEqual([
    "Low",
    [expect.objectContaining({ draft: expect.objectContaining({ citIndex: 1 }) })],
    [expect.objectContaining({ headline: "Low borrowed a church organ for a week" })],
  ]);
  expect(result.stories).toEqual([
    { headline: "Low recorded a single in a bus shelter in Duluth", url: "https://example.org/1" },
  ]);
});

it("drops what the editor rejects", async () => {
  m.leftover.mockReturnValue([passage(1)]);
  m.select.mockResolvedValue([passage(1)]);
  m.write.mockResolvedValueOnce(draft(1, "Low recorded a single in a bus shelter in Duluth"));
  m.review.mockResolvedValue([]);
  expect(await runSongHandoff(input)).toMatchObject({ checked: 1, stories: [] });
});

it("makes no model call when nothing was set aside", async () => {
  m.leftover.mockReturnValue([]);
  expect(await runSongHandoff(input)).toMatchObject({
    leftover: 0,
    leads: 0,
    stories: [],
    seconds: 0,
  });
  expect(m.select).not.toHaveBeenCalled();
});
