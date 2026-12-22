import { expect, it, vi } from "vitest";
import { writeStoryDrafts } from "../writeStoryDrafts";
import { verifyStoryDrafts } from "../verifyStoryDrafts";
import { artistPassages } from "../artistPassages";
import { storiesJobStateSchema } from "../schemas";

const call = vi.hoisted(() => vi.fn());
vi.mock("@/lib/ai/generateObject", () => ({ generateObject: call }));
const first =
  "Low made the first arrangement inside a bus shelter in Minnesota, using a borrowed tape recorder.";
const other = "Low recorded a duet with Joan in a church basement with Joe on the organ.";
const pages = artistPassages(
  "Low",
  [first, other].map((text, i) => ({
    title: "Low",
    url: "https://example.org/" + i,
    image: null,
    text,
  })),
).map(p => ({ ...p, focus: p.text === first ? ("artist" as const) : ("discovery" as const) }));
const research = {
  artistName: "Low",
  lore: "unsupported context",
  citations: pages,
  passageCount: 2,
};

it("writes separately, binds the citation itself, and checks the exact same material after a restart", async () => {
  call.mockImplementation(async ({ prompt }) => {
    const { passage, focus } = JSON.parse(prompt);
    expect(prompt).not.toContain("unsupported context");
    expect([first, other]).toContain(passage);
    expect(prompt).not.toContain(passage === first ? other : first);
    const recommendedArtist = focus === "artist" ? null : "Joan";
    return {
      output: { headline: "Low played", text: "With Joan", citIndex: 123, recommendedArtist },
    };
  });
  const drafts = await writeStoryDrafts(research);
  expect(call).toHaveBeenCalledTimes(2);
  expect(drafts.map(d => d.citIndex)).toEqual(pages.map(p => p.index));
  const saved = storiesJobStateSchema.parse({ phase: "check", research, drafts });
  expect(saved.research.citations).toEqual(pages);
  call.mockImplementation(async ({ prompt }) => {
    const docs = JSON.parse(prompt);
    expect(docs.map((d: { document: string }) => d.document)).toEqual(pages.map(p => p.text));
    return {
      output: {
        checks: docs.map((d: { index: number; document: string }) => ({
          index: d.index,
          supported: true,
          excerpt: d.document,
        })),
      },
    };
  });
  expect(await verifyStoryDrafts(saved.drafts, saved.research.citations)).toHaveLength(2);
});

it("never treats an unsupported discovery artist as an established connection", async () => {
  call.mockResolvedValue({
    output: { headline: "Low", text: "Invented played", recommendedArtist: "Invented" },
  });
  const [p] = pages.filter(p => p.focus === "discovery");
  const [draft] = await writeStoryDrafts({ ...research, citations: [p] });
  expect(draft.recommendedArtist).toBeNull();
});

it("keeps a good draft if the second writer returns no usable response", async () => {
  call.mockResolvedValueOnce({
    output: { headline: "Low played", text: "At a bus shelter", recommendedArtist: null },
  });
  call.mockRejectedValueOnce(new Error("failed call"));
  const out = await writeStoryDrafts(research);
  expect(out).toHaveLength(2);
  expect(out[0].headline).toBe("Low played");
  expect(out[1]).toMatchObject({
    headline: "",
    text: "",
    writerFailed: true,
    citIndex: pages[1].index,
  });
});

it("preserves the worker's retry when all calls fail", async () => {
  call.mockRejectedValue(new Error("provider outage"));
  await expect(writeStoryDrafts(research)).rejects.toThrow("provider outage");
});

it("keeps listening cues and unattributed criticism out of artist cards", async () => {
  call.mockResolvedValue({ output: { headline: "", text: "", recommendedArtist: null } });
  await writeStoryDrafts(research);
  expect(call.mock.calls.at(-1)![0].instructions).toContain("Do not describe how the track sounds");
});

it("on a song's run, asks for that song's part of the passage, or nothing", async () => {
  // Seen on staging (2026-12-21): an interview passage that named "The Worst Band In The World"
  // was told as a story about "Dreadlock Holiday" and saved under the first song.
  const { writeArtistPassage } = await import("../writeArtistPassage");
  call.mockReset();
  call.mockResolvedValue({ output: { headline: "", text: "", recommendedArtist: null } });
  await writeArtistPassage("Low", pages[0], 1000, "Lullaby");
  await writeArtistPassage("Low", pages[0], 1000);
  const [song, artist] = call.mock.calls.map(([options]) => options);
  expect(JSON.parse(song.prompt).song).toBe("Lullaby");
  expect(song.instructions).toContain("nothing about that song");
  expect(JSON.parse(artist.prompt).song).toBeUndefined();
  expect(artist.instructions).not.toContain("nothing about that song");
});
