import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  pick: vi.fn(),
  write: vi.fn(),
  verify: vi.fn(),
  story: vi.fn(),
  save: vi.fn(),
}));
vi.mock("../pickFirstLead", () => ({ pickFirstLead: m.pick }));
vi.mock("../writeArtistPassage", () => ({ writeArtistPassage: m.write }));
vi.mock("../verifyStoryDrafts", () => ({ verifyStoryDrafts: m.verify }));
vi.mock("../toNewStory", () => ({ toNewStory: m.story }));
vi.mock("../storyPhotoOf", () => ({ storyPhotoOf: async () => "https://img.example/a.jpg" }));
vi.mock("../saveStoryNow", () => ({ saveStoryNow: m.save }));
const { writeFirstStory } = await import("../writeFirstStory");

const artist = { id: "a1", name: "Low" } as never;
const origin = { start: 0, end: 10, digest: "d".repeat(64) };
const article = {
  index: 3,
  url: "https://example.org/1",
  title: "Low",
  text: "p",
  image: null,
  origin,
};
const caption = {
  ...article,
  index: 1,
  origin: { ...origin, instagram: { postId: "1", handle: "low", postedAt: "", revision: "" } },
};
const draft = {
  kind: "artist",
  citIndex: 3,
  headline: "Low taped it",
  text: "In a hall.",
  recommendedArtist: null,
};
const id = "11111111-2222-4333-8444-555555555555";

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  m.pick.mockImplementation(async (_: string, ps: unknown[]) => ps[0]);
  m.write.mockResolvedValue(draft);
  m.verify.mockImplementation(async (ds: unknown[], ps: unknown[]) => [
    { draft: ds[0], page: ps[0] },
  ]);
  m.story.mockResolvedValue({ kind: "artist", headline: "Low taped it", origin });
  m.save.mockResolvedValue(id);
});

it("picks from articles only, writes, checks and saves one story with its receipt", async () => {
  const told = await writeFirstStory(artist, [caption, article] as never, 20000);
  expect(m.pick.mock.calls[0][1]).toEqual([article]);
  expect(m.write.mock.calls[0][1]).toMatchObject({ index: 3, focus: "artist" });
  expect(m.save).toHaveBeenCalledWith("a1", expect.objectContaining({ independent: true }), true);
  expect(told).toEqual({ index: 3, id, key: `${origin.digest}:0:10` });
});

it("saves nothing when there is no pick, no copy, no proof or no photo", async () => {
  m.pick.mockResolvedValueOnce(undefined);
  expect(await writeFirstStory(artist, [article] as never, 20000)).toBeUndefined();
  m.write.mockResolvedValueOnce({ ...draft, headline: "" });
  expect(await writeFirstStory(artist, [article] as never, 20000)).toBeUndefined();
  m.verify.mockResolvedValueOnce([]);
  expect(await writeFirstStory(artist, [article] as never, 20000)).toBeUndefined();
  m.story.mockResolvedValueOnce(null);
  expect(await writeFirstStory(artist, [article] as never, 20000)).toBeUndefined();
  expect(m.save).not.toHaveBeenCalled();
});

it("never fails the job, and never saves after its time is up", async () => {
  m.write.mockRejectedValueOnce(new Error("model down"));
  expect(await writeFirstStory(artist, [article] as never, 20000)).toBeUndefined();
  expect(await writeFirstStory(artist, [article] as never, 0)).toBeUndefined();
  expect(m.save).not.toHaveBeenCalled();
});
