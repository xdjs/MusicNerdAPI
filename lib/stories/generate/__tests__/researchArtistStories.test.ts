import { beforeEach, expect, it, vi } from "vitest";
import { researchArtistStories } from "../researchArtistStories";
const m = vi.hoisted(() => ({ saved: vi.fn(), search: vi.fn(), choose: vi.fn() }));
vi.mock("../artistStorySources", () => ({ artistStorySources: m.saved }));
vi.mock("../publicStoryDocuments", () => ({
  publicStoryDocuments: async (_: string, docs: unknown) => docs,
}));
vi.mock("@/lib/exa/searchExa", () => ({ searchExa: m.search }));
vi.mock("../artistStoryHistory", () => ({ artistStoryHistory: async () => [] }));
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
  m.search.mockResolvedValue([]);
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
