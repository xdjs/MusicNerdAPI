import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  pick: vi.fn(),
  write: vi.fn(),
  verify: vi.fn(),
  story: vi.fn(),
  save: vi.fn(),
}));
vi.mock("../pickFirstLeads", () => ({ pickFirstLeads: m.pick }));
vi.mock("../writeArtistPassage", () => ({ writeArtistPassage: m.write }));
vi.mock("../verifyStoryDrafts", () => ({ verifyStoryDrafts: m.verify }));
vi.mock("../toNewStory", () => ({ toNewStory: m.story }));
vi.mock("../storyPhotoOf", () => ({ storyPhotoOf: async () => "https://img.example/a.jpg" }));
vi.mock("../saveFirstStory", () => ({ saveFirstStory: m.save }));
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
  m.pick.mockImplementation(async (_: string, ps: unknown[]) => ps.slice(0, 3));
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
  expect(m.save).toHaveBeenCalledWith(
    "a1",
    expect.objectContaining({ independent: true }),
    0,
    undefined,
  );
  expect(told).toEqual([{ index: 3, id, key: `${origin.digest}:0:10` }]);
});

it("on a song's run, picks for the song and saves what it tells as the song's story", async () => {
  await writeFirstStory(artist, [article] as never, 20000, ["Told before"], "Lullaby");
  expect(m.pick.mock.calls[0].slice(3)).toEqual([["Told before"], "Lullaby"]);
  // The writer is told the song, so it tells that song's part of a passage about several.
  expect(m.write.mock.calls[0][3]).toBe("Lullaby");
  // The writer's artist draft becomes the song's story before its photo and save.
  expect(m.story.mock.calls[0][0]).toMatchObject({ kind: "track" });
  expect(m.save).toHaveBeenCalledWith("a1", expect.anything(), 0, {
    track: "Lullaby",
    album: null,
  });
});

it("saves nothing when there is no pick, no copy, no proof or no photo", async () => {
  m.pick.mockResolvedValueOnce([]);
  expect(await writeFirstStory(artist, [article] as never, 20000)).toEqual([]);
  m.write.mockResolvedValueOnce({ ...draft, headline: "" });
  expect(await writeFirstStory(artist, [article] as never, 20000)).toEqual([]);
  m.verify.mockResolvedValueOnce([]);
  expect(await writeFirstStory(artist, [article] as never, 20000)).toEqual([]);
  m.story.mockResolvedValueOnce(null);
  expect(await writeFirstStory(artist, [article] as never, 20000)).toEqual([]);
  expect(m.save).not.toHaveBeenCalled();
});

it("never fails the job, and never saves after its time is up", async () => {
  m.write.mockRejectedValueOnce(new Error("model down"));
  expect(await writeFirstStory(artist, [article] as never, 20000)).toEqual([]);
  expect(await writeFirstStory(artist, [article] as never, 0)).toEqual([]);
  expect(m.save).not.toHaveBeenCalled();
});

it("tries three leads at once and saves every one that passes, counting those before it", async () => {
  const leads = [3, 4, 5].map(index => ({ ...article, index }));
  m.write.mockImplementation(async (_: string, page: { index: number }) =>
    page.index === 3 ? { ...draft, headline: "" } : { ...draft, citIndex: page.index },
  );
  const told = await writeFirstStory(artist, leads as never, 20000);
  expect(m.write).toHaveBeenCalledTimes(3);
  expect(m.save.mock.calls.map(call => call[2])).toEqual([0, 1]);
  expect(told.map(story => story.index)).toEqual([4, 5]);
});

it("stops counting a story another run saved first, and leaves slow leads behind", async () => {
  const leads = [3, 4, 5].map(index => ({ ...article, index }));
  const each = (_: string, page: { index: number }) => ({ ...draft, citIndex: page.index });
  m.write.mockImplementation(async (name: string, page: { index: number }) => each(name, page));
  m.save.mockResolvedValueOnce(null).mockResolvedValue(id);
  expect((await writeFirstStory(artist, leads as never, 20000)).length).toBe(2);
  expect(m.save.mock.calls.map(call => call[2])).toEqual([0, 0, 1]);
  m.save.mockReset().mockResolvedValue(id);
  m.write.mockImplementation((name: string, page: { index: number }) =>
    page.index === 3 ? Promise.resolve(each(name, page)) : new Promise(() => undefined),
  );
  vi.useFakeTimers();
  const run = writeFirstStory(artist, leads as never, 9000);
  await vi.advanceTimersByTimeAsync(9000);
  expect((await run).map(story => story.index)).toEqual([3]);
  vi.useRealTimers();
});

it("logs why nothing was saved", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  m.verify.mockImplementationOnce(
    async (ds: unknown[], _ps: unknown, reject: (d: unknown, r: string) => void) => {
      reject(ds[0], "short_excerpt");
      return [];
    },
  );
  expect(await writeFirstStory(artist, [article] as never, 20000)).toEqual([]);
  expect(warn.mock.calls[0][1]).toEqual(["short_excerpt"]);
  m.pick.mockResolvedValueOnce([]);
  await writeFirstStory(artist, [article] as never, 20000);
  expect(warn.mock.calls[1][1]).toBe("no_pick");
  warn.mockRestore();
});

it("saves one event once, and never one already told in other words", async () => {
  const leads = [3, 4, 5].map(index => ({ ...article, index }));
  const headlines: Record<number, string> = {
    3: "A Jamaican man told Graham Gouldman he didn’t like cricket, then said he loved it",
    4: "A Jamaican man told Graham Gouldman he loved cricket, not just liked it",
    5: "Jonathan King said he dreamed of the band on the Hammersmith Odeon marquee",
  };
  m.write.mockImplementation(async (_: string, page: { index: number }) => ({
    ...draft,
    citIndex: page.index,
    headline: headlines[page.index],
  }));
  m.story.mockImplementation(async (written: { headline: string }) => ({
    kind: "artist",
    headline: written.headline,
    origin,
  }));
  const told = await writeFirstStory(artist, leads as never, 20000, [
    "Jonathan King said he saw the band on a Hammersmith Odeon hoarding in a dream",
  ]);
  // The cricket story once; the dream is already told about the artist.
  expect(m.save).toHaveBeenCalledTimes(1);
  expect(told).toHaveLength(1);
});
