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
  expect(write.mock.calls.every(([, , ms]) => ms <= 20000)).toBe(true);
});

it("uses spare search and writer time for late replies without going past the deadline", async () => {
  const citations = Array.from({ length: 12 }, (_, index) => ({
    index,
    url: "https://example.org/p",
    title: "Bio",
    text: "Passage " + index,
    image: null,
  }));
  const research = { artistName: "Low", lore: "", citations, passageCount: 20 };
  const now = vi.spyOn(Date, "now").mockReturnValue(1000);
  try {
    write.mockReset().mockImplementation(async (_, { index }, ms) => {
      if (index === 6) now.mockReturnValue(9000);
      if (index >= 7 && ms < 13000) throw Error("late");
      return { citIndex: index };
    });
    const drafts = await writeStoryDrafts(research, 40000);
    expect(drafts.some(d => d.writerFailed)).toBe(false);
    expect(write.mock.calls[0][2]).toBe(19000);
    expect(write.mock.calls[7][2]).toBe(20000);
    now.mockReturnValue(1000);
    write.mockClear();
    await writeStoryDrafts(research, 23000);
    expect(write.mock.calls[0][2]).toBe(10500);
    expect(write.mock.calls[7][2]).toBe(13000);
    write.mockClear();
    await expect(writeStoryDrafts(research, 9500)).rejects.toThrow();
    expect(write).not.toHaveBeenCalled();
  } finally {
    now.mockRestore();
  }
});

it("tells the writer the song on a song's run, and nothing on an artist's", async () => {
  const citations = [
    {
      index: 0,
      url: "https://example.org/a",
      title: "Notes",
      image: null,
      text: "Page",
      focus: "artist" as const,
    },
  ];
  write.mockReset();
  write.mockResolvedValue({ citIndex: 0 });
  const research = { artistName: "Low", lore: "", citations, passageCount: 1 };
  await writeStoryDrafts({ ...research, target: { track: "Lullaby", album: null } });
  await writeStoryDrafts(research);
  expect(write.mock.calls.map(call => call[3])).toEqual(["Lullaby", undefined]);
});
