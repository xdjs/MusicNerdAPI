import { describe, it, expect, vi, beforeEach } from "vitest";

const fetchExaContents = vi.hoisted(() => vi.fn());
const checkStorySupport = vi.hoisted(() => vi.fn());
vi.mock("@/lib/exa/fetchExaContents", () => ({ fetchExaContents }));
vi.mock("@/lib/stories/generate/checkStorySupport", () => ({ checkStorySupport }));
const { verifyStoryDrafts } = await import("@/lib/stories/generate/verifyStoryDrafts");

const proof = "Bio Ritmo formed in Richmond, Virginia in 1991 as a salsa band.";
const draft = (citIndex: number, headline = "H") =>
  ({ kind: "artist", headline, text: "T", citIndex, recommendedArtist: null }) as const;
const citations = [
  { index: 1, url: "https://npr.org/a", title: "NPR", text: "", image: null },
  { index: 2, url: "https://b.com", title: "B", text: `Intro. ${proof} More.`, image: null },
  { index: 3, url: "https://open.spotify.com/artist/x", title: "S", text: proof, image: null },
];

beforeEach(() => {
  fetchExaContents.mockReset().mockResolvedValue([
    {
      url: "https://npr.org/a",
      title: "NPR",
      text: `x ${proof}`,
      image: "https://npr.org/i.jpg",
    },
  ]);
  checkStorySupport.mockReset();
});

describe("verifyStoryDrafts", () => {
  it("keeps stories whose excerpt is really in the cited page", async () => {
    checkStorySupport.mockResolvedValue([
      { index: 0, supported: true, excerpt: proof },
      { index: 1, supported: true, excerpt: "not   on the page at all, though long enough here" },
    ]);
    const kept = await verifyStoryDrafts([draft(1), draft(2, "H2")], citations);
    expect(fetchExaContents).toHaveBeenCalledWith(["https://npr.org/a"]);
    expect(kept).toHaveLength(1);
    expect(kept[0].page.image).toBe("https://npr.org/i.jpg");
  });

  it("drops unsupported, short-excerpt and streaming-host stories without a check", async () => {
    checkStorySupport.mockResolvedValue([
      { index: 0, supported: false, excerpt: proof },
      { index: 1, supported: true, excerpt: "Bio Ritmo" },
    ]);
    expect(await verifyStoryDrafts([draft(1), draft(2), draft(3)], citations)).toEqual([]);
    expect(checkStorySupport.mock.calls[0][0]).toHaveLength(2);
  });

  it("makes no model call when nothing can be checked", async () => {
    expect(await verifyStoryDrafts([draft(3)], citations)).toEqual([]);
    expect(checkStorySupport).not.toHaveBeenCalled();
  });
});
