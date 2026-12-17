import { expect, it, vi } from "vitest";
import { selectArtistLeads } from "../selectArtistLeads";
import { orderStories } from "../orderStories";
import { verifyStoryDrafts } from "../verifyStoryDrafts";
const call = vi.hoisted(() => vi.fn());
vi.mock("@/lib/ai/generateObject", () => ({ generateObject: call }));
const pages = Array.from({ length: 19 }, (_, i) => ({
  url: "https://artist.example/file.pdf",
  index: i + 1,
  title: "artist",
  image: null,
  text: "The drummer played using a set of spoons at station number " + i,
  origin: { locator: "p." + (i + 1), digest: String(i).padStart(64, "0"), start: 0, end: 60 },
}));
const rows = pages.map((page, i) => ({
  page,
  draft: {
    citIndex: page.index,
    kind: i < 14 ? ("artist" as const) : ("discovery" as const),
    headline: "Station " + i,
    text: "Event " + i,
    recommendedArtist: i < 14 ? null : "Other " + i,
  },
}));
it("allows up to 12 distinct artist passages with two independent discovery slots", async () => {
  call.mockResolvedValueOnce({
    output: {
      artist: [77, 1, ...pages.slice(0, 14).map(p => p.index)],
      discovery: [1, 15, 16, 17],
    },
  });
  const picks = await selectArtistLeads("Artist", pages);
  expect(picks.map(p => p.index)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 15, 16]);
  expect(orderStories(rows).map(p => p.page.index)).toEqual(picks.map(p => p.index));
  expect(orderStories(rows, "album")).toHaveLength(1);
});
it("checks no more than four drafts per request and keeps verdicts within their batch", async () => {
  call.mockReset();
  call.mockImplementation(({ prompt }) => {
    const items = JSON.parse(prompt);
    expect(items.length).toBeLessThanOrEqual(4);
    const checks = items.map((item: { index: number; document: string }) => ({
      index: item.index,
      supported: true,
      excerpt: item.document,
    }));
    return { output: { checks } };
  });
  const verified = await verifyStoryDrafts(
    rows.slice(0, 11).map(r => r.draft),
    pages,
  );
  expect(verified.map(v => v.page.index)).toEqual(pages.slice(0, 11).map(p => p.index));
  expect(call).toHaveBeenCalledTimes(3);
});
