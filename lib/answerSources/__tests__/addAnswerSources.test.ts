import { beforeEach, expect, it, vi } from "vitest";
import { addAnswerSources } from "../addAnswerSources";

const m = vi.hoisted(() => ({ execute: vi.fn(), find: vi.fn() }));
vi.mock("@/lib/db/db", () => ({ db: { execute: m.execute } }));
vi.mock("../findAnswerSourceUrls", () => ({ findAnswerSourceUrls: m.find }));
const artist = { id: "a", name: "Artist", instagram: null };
const answer = {
  id: "interview:1",
  kind: "interview",
  sourceUrl: null as string | null,
  imageUrl: null as string | null,
  imageCaption: "Artist portrait",
};
const url = "https://www.instagram.com/p/B/";
beforeEach(() => {
  vi.resetAllMocks();
  m.execute.mockResolvedValue([{ id: "1", question_key: "k" }]);
  m.find.mockResolvedValue(new Map([["k", url]]));
});

it("reads nothing when there are no answers", async () => {
  const items = [{ ...answer, id: "release:1", kind: "release" }];
  expect(await addAnswerSources(artist, items)).toBe(items);
  expect(m.execute).not.toHaveBeenCalled();
});
it("links an answer to its source", async () => {
  expect(await addAnswerSources(artist, [answer])).toEqual([{ ...answer, sourceUrl: url }]);
});
it("shows the post's image when that post is in Latest", async () => {
  const post = {
    ...answer,
    id: "instagram:1",
    kind: "instagram",
    sourceUrl: url,
    imageUrl: "https://img.example/1.jpg",
    imageDimensions: { width: 4, height: 5 },
  };
  expect((await addAnswerSources(artist, [answer, post]))[0]).toMatchObject({
    sourceUrl: url,
    imageUrl: post.imageUrl,
    imageDimensions: post.imageDimensions,
    imageCaption: "The post behind this answer",
  });
});
it("still returns Latest when the sources can't be read", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.execute.mockRejectedValue(new Error("db down"));
  expect(await addAnswerSources(artist, [answer])).toEqual([answer]);
});
