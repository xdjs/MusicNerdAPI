import { it, expect, vi } from "vitest";
import { writeStoryDrafts } from "../writeStoryDrafts";

const write = vi.hoisted(() => vi.fn());
vi.mock("../writeArtistPassage", () => ({ writeArtistPassage: write }));

it("bounds concurrent writes, retaining order and failure positions across both waves", async () => {
  const citations = Array.from({ length: 14 }, (_, index) => ({
    index,
    url: "https://example.org/page",
    title: "Notes",
    image: null,
    text: "Page " + index,
    focus: index < 12 ? ("artist" as const) : ("discovery" as const),
  }));
  let active = 0,
    peak = 0;
  write.mockImplementation(async (_artist, { index }) => {
    peak = Math.max(peak, ++active);
    await Promise.resolve();
    active--;
    if (index === 8) throw new Error("Timeout");
    return { citIndex: index };
  });
  const drafts = await writeStoryDrafts({
    artistName: "Low",
    lore: "",
    citations,
    passageCount: 22,
  });
  expect(peak).toBe(7);
  expect(drafts.map(d => d.citIndex)).toEqual(citations.map(c => c.index));
  expect(drafts[8].writerFailed).toBe(true);
  expect(write.mock.calls.every(([, , ms]) => ms <= 10500)).toBe(true);
});
