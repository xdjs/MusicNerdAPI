import { describe, it, expect, vi, beforeEach } from "vitest";

const artistResearch = vi.hoisted(() => vi.fn());
vi.mock("../researchArtistStories", () => ({ researchArtistStories: artistResearch }));
const getArtistDoc = vi.hoisted(() => vi.fn());
const searchExa = vi.hoisted(() => vi.fn());
vi.mock("@/lib/lore/getArtistDoc", () => ({ getArtistDoc }));
vi.mock("@/lib/exa/searchExa", () => ({ searchExa }));
vi.mock("@/lib/stories/generate/fillFromVault", () => ({
  fillFromVault: async (_: string, c: unknown) => c,
}));
const { gatherStoryResearch } = await import("@/lib/stories/generate/gatherStoryResearch");

const page = (url: string, text: string) => ({ url, title: "T", text, image: null });

beforeEach(() => {
  getArtistDoc.mockReset();
  searchExa.mockReset();
});

describe("gatherStoryResearch", () => {
  it("for a release uses the Lore's sources and adds discovery pages that name the artist", async () => {
    getArtistDoc.mockResolvedValue({
      content: "Formed in 1991 [2].",
      sources: [
        { id: 1, kind: "interview", label: "Q&A", url: null },
        { id: 2, kind: "vault", label: "NPR", url: "https://npr.org/a" },
      ],
    });
    searchExa.mockResolvedValue([
      page("https://npr.org/a", "Bio Ritmo"),
      page("https://b.com", "Bio Ritmo and Orquesta Akokán"),
      page("https://c.com", "someone else"),
    ]);
    const r = await gatherStoryResearch("a1", "Bio Ritmo", { track: null, album: "Release" });
    expect(searchExa).toHaveBeenCalledTimes(2);
    expect(r.lore).toBe("Formed in 1991 [2].");
    expect(r.citations.map(c => [c.index, c.url])).toEqual([
      [2, "https://npr.org/a"],
      [3, "https://b.com"],
    ]);
  });

  it("routes untargeted requests to the single-source artist flow", async () => {
    await gatherStoryResearch("a1", "Bio Ritmo");
    expect(artistResearch).toHaveBeenCalledWith("a1", "Bio Ritmo", undefined);
    expect(searchExa).not.toHaveBeenCalled();
    expect(getArtistDoc).not.toHaveBeenCalled();
  });

  it("also searches for the track, and carries it in the research", async () => {
    getArtistDoc.mockResolvedValue(undefined);
    searchExa.mockResolvedValue([]);
    const target = { track: "Bilongo", album: "Puerta del Sur" };
    const r = await gatherStoryResearch("a1", "Bio Ritmo", target);
    expect(searchExa).toHaveBeenCalledTimes(3);
    expect(searchExa.mock.calls.map(([q]) => q)).toContainEqual(
      expect.stringContaining('"Bilongo" "Bio Ritmo" song'),
    );
    expect(r.target).toEqual(target);
  });

  it("searches for the album when there is no track", async () => {
    getArtistDoc.mockResolvedValue(undefined);
    searchExa.mockResolvedValue([]);
    await gatherStoryResearch("a1", "Bio Ritmo", { track: null, album: "Puerta del Sur" });
    expect(searchExa.mock.calls.map(([q]) => q)).toContainEqual(
      expect.stringContaining('"Puerta del Sur" "Bio Ritmo" album'),
    );
  });
});
