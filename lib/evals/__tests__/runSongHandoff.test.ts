import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  documents: vi.fn(),
  history: vi.fn(),
  songs: vi.fn(),
  leftover: vi.fn(),
  select: vi.fn(),
  write: vi.fn(),
  verify: vi.fn(),
}));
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

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  m.documents.mockResolvedValue([
    { url: "https://example.org/1", title: "T", image: null, text: "y".repeat(900) },
  ]);
  m.history.mockResolvedValue([
    { headline: "Low borrowed a church organ for a week", text: "T", proof: "p1" },
  ]);
  m.songs.mockResolvedValue([]);
  m.verify.mockImplementation(async (drafts: { citIndex: number }[], pages: { index: number }[]) =>
    drafts.map(d => ({ draft: d, page: pages.find(p => p.index === d.citIndex) })),
  );
});

it("counts what was set aside and keeps only new, checked stories that are not the song's own", async () => {
  m.leftover.mockReturnValue([passage(1), passage(2), passage(3), passage(4)]);
  m.select.mockResolvedValue([passage(1), passage(2), passage(3), passage(4)]);
  m.write
    .mockResolvedValueOnce(draft(1, "Low recorded a single in a bus shelter in Duluth"))
    .mockResolvedValueOnce(draft(2, "Low borrowed a church organ for one week"))
    .mockResolvedValueOnce(draft(3, "Low wrote Lullaby on a borrowed tape recorder"))
    .mockRejectedValueOnce(new Error("timeout"));
  const result = await runSongHandoff(input);
  expect(m.leftover).toHaveBeenCalledWith("Low", expect.anything(), "Lullaby", new Set(["p1"]));
  // The artist's rules choose: no song is passed to the selection or the writer.
  expect(m.select.mock.calls[0][4]).toBeUndefined();
  expect(m.write.mock.calls[0][3]).toBeUndefined();
  expect(result).toMatchObject({
    pages: 1,
    longestPage: 900,
    leftover: 4,
    leftoverChars: 400,
    leads: 4,
    written: 3,
    repeats: 2,
  });
  expect(result.stories).toEqual([
    { headline: "Low recorded a single in a bus shelter in Duluth", url: "https://example.org/1" },
  ]);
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
