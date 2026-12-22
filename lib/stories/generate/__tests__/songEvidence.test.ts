import { expect, it, vi, beforeEach } from "vitest";
import type { z } from "zod";
import { checkStoriesPhase } from "../checkStoriesPhase";
import { writeFirstStory } from "../writeFirstStory";
import type { ArtistRow } from "@/lib/artists/types";
import type { ResearchJob } from "@/lib/research/types";

const m = vi.hoisted(() => ({ check: vi.fn(), early: vi.fn(), finish: vi.fn(), write: vi.fn() }));
vi.mock("@/lib/ai/generateObject", () => ({ generateObject: m.check }));
vi.mock("@/lib/exa/fetchExaContents", () => ({ fetchExaContents: async () => [] }));
vi.mock("../currentPassages", () => ({ currentPassages: async () => [page] }));
vi.mock("../pickFirstLeads", () => ({ pickFirstLeads: async () => [page] }));
vi.mock("../writeArtistPassage", () => ({ writeArtistPassage: m.write }));
vi.mock("../storyPhotoOf", () => ({ storyPhotoOf: async () => null }));
vi.mock("../toNewStory", () => ({ toNewStory: async () => ({ origin: page.origin }) }));
vi.mock("../saveFirstStory", () => ({ saveFirstStory: m.early }));
vi.mock("../saveStories", () => ({ saveStories: m.finish }));
vi.mock("../artistStoryHistory", () => ({ artistStoryHistory: async () => [] }));
vi.mock("../songStoriesTold", () => ({ songStoriesTold: async () => [] }));
vi.mock("../buildSupportStory", () => ({ buildSupportStory: async () => null }));

const artist = { id: "a", name: "10cc" } as ArtistRow;
const job = { id: "j" } as ResearchJob;
const track = "The Worst Band In The World";
const proof = "10cc had to change the record for the BBC to play it.";
const other = "The trip to Jamaica and Barbados inspired Dreadlock Holiday.";
const page = {
  index: 3,
  url: "https://example.org/interview",
  title: "10cc",
  image: null,
  text: `${track}: ${proof} ${other}`,
  origin: { start: 0, end: 160, digest: "d".repeat(64) },
};
const draft = {
  kind: "track" as const,
  citIndex: 3,
  headline: "The BBC edit",
  text: proof,
  recommendedArtist: null,
};

function verdict(excerpt: string, aboutSong?: boolean) {
  const checks = [{ index: 0, supported: true, excerpt, aboutSong }];
  m.check.mockImplementation(({ schema }: { schema: z.ZodType }) => ({
    output: schema.parse({ checks }),
  }));
}
async function final(text: string, title = track) {
  return checkStoriesPhase(job, artist, {
    phase: "check",
    drafts: [{ ...draft, text }],
    research: {
      artistName: "10cc",
      citations: [page],
      lore: "",
      passageCount: 1,
      target: { track: title, album: null },
    },
  });
}
beforeEach(() => {
  vi.clearAllMocks();
  m.early.mockResolvedValue("story");
  m.finish.mockResolvedValue(1);
  m.write.mockResolvedValue({ ...draft, kind: "artist" });
});

it("checks the requested recording before the early save without another round trip", async () => {
  verdict(other, false);
  m.write.mockResolvedValueOnce({ ...draft, kind: "artist", headline: "A trip", text: other });
  await writeFirstStory(artist, [page], 20000, [], track);
  expect(m.check).toHaveBeenCalledTimes(1);
  expect(m.early).not.toHaveBeenCalled();
  const { prompt, instructions } = m.check.mock.calls[0][0];
  expect(JSON.parse(prompt)[0].song).toEqual({ artist: "10cc", title: track });
  expect(instructions).toContain("aboutSong");
});

it.each([false, undefined])(
  "drops a supported but unrelated or unchecked draft (%s) from the full batch",
  async aboutSong => {
    verdict(other, aboutSong);
    await final(other, "Silly Love");
    expect(m.check).toHaveBeenCalledTimes(1);
    expect(JSON.parse(m.check.mock.calls[0][0].prompt)[0].song.title).toBe("Silly Love");
    expect(m.finish.mock.calls[0][2]).toBeNull();
    expect(m.finish.mock.calls[0][4].report.rejections[0]).toMatchObject({ reason: "unsupported" });
  },
);

it("keeps a verified connection without repeating the song title in the copy", async () => {
  verdict(proof, true);
  await writeFirstStory(artist, [page], 20000, [], track);
  await final(proof);
  expect(m.early).toHaveBeenCalledTimes(1);
  expect(m.finish.mock.calls[0][2]).toHaveLength(1);
  expect(m.check).toHaveBeenCalledTimes(2);
});
