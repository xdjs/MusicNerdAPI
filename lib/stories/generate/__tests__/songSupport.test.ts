import { expect, it, vi } from "vitest";
import { verifyStoryDrafts } from "../verifyStoryDrafts";
import type { z } from "zod";

const call = vi.hoisted(() => vi.fn());
vi.mock("@/lib/ai/generateObject", () => ({ generateObject: call }));
vi.mock("@/lib/exa/fetchExaContents", () => ({ fetchExaContents: async () => [] }));
const song = { artist: "Low", title: "Lullaby" };
const excerpt = "We borrowed a reel machine to cut the other song on the album.";
const page = {
  index: 1,
  url: "https://www.instagram.com/p/code/",
  title: "@low",
  text: excerpt,
  image: null,
  origin: {
    start: 0,
    end: excerpt.length,
    digest: "a".repeat(64),
    instagram: {
      postId: "1",
      handle: "low",
      postedAt: "2024-01-01T00:00:00Z",
      revision: "a".repeat(64),
    },
  },
};
const draft = {
  kind: "track" as const,
  citIndex: 1,
  headline: "Borrowed",
  text: excerpt,
  recommendedArtist: null,
};
const result = { supported: true, excerpt, aboutSong: false, index: 0 };

it("rejects unrelated copy without paying for a second caption check", async () => {
  call.mockImplementation(({ schema }: { schema: z.ZodType }) => ({
    output: schema.parse({ checks: [result, { ...result, index: 1 }] }),
  }));
  const artist = { ...draft, kind: "artist" as const };
  const reject = vi.fn();
  const kept = await verifyStoryDrafts([draft, artist], [page], reject, song);
  expect(kept.map(item => item.draft)).toEqual([artist]);
  expect(call).toHaveBeenCalledTimes(1);
  expect(reject).toHaveBeenCalledWith(draft, "unsupported", {
    field: "both",
    category: "identity",
  });
  expect(JSON.parse(call.mock.calls[0][0].prompt)[1]).not.toHaveProperty("song");
});

it("keeps the target through the existing isolated caption retry", async () => {
  call
    .mockReset()
    .mockResolvedValueOnce({ output: { checks: [] } })
    .mockResolvedValueOnce({ output: { checks: [result] } });
  expect(await verifyStoryDrafts([draft], [page], undefined, song)).toEqual([]);
  expect(call).toHaveBeenCalledTimes(2);
  expect(JSON.parse(call.mock.calls[1][0].prompt)[0].song).toEqual(song);
});
