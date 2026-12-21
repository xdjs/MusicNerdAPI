import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ job: vi.fn(), read: vi.fn() }));
vi.mock("@/lib/stories/latestStoriesJob", () => ({ latestStoriesJob: m.job }));
vi.mock("@/lib/stories/readArtistStories", () => ({ readArtistStories: m.read }));
const { readStoriesRequest } = await import("@/lib/stories/readStoriesRequest");

const story = { id: "s1", kind: "artist", headline: "H", text: "T" };
const NONE = { track: null, album: null };
const empty = { generating: false, stories: { track: [], album: [], artist: [] } };
const full = { generating: true, stories: { track: [], album: [], artist: [story] } };

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  m.read.mockResolvedValue(empty);
  m.job.mockResolvedValue(null);
});

it("is ready with the stories, whatever the job says", async () => {
  m.read.mockResolvedValue(full);
  m.job.mockResolvedValue({ id: "j1", status: "failed" });
  expect(await readStoriesRequest("a1")).toEqual({ state: "ready", ...full });
  expect(m.read).toHaveBeenCalledWith("a1", NONE, "grouped");
  expect(m.job).toHaveBeenCalledWith("a1", NONE);
});

it.each([
  ["live", "researching"],
  ["done", "none"],
  ["failed", "failed"],
])("with no stories a %s job is %s", async (status, state) => {
  m.job.mockResolvedValue({ id: "j1", status });
  expect(await readStoriesRequest("a1")).toEqual({ state, jobId: "j1" });
});

it("is not started with no stories and no job", async () => {
  expect(await readStoriesRequest("a1")).toEqual({ state: "not_started" });
});

it("reads the job before the stories, so a job finishing in between is never 'none'", async () => {
  await readStoriesRequest("a1");
  expect(m.job.mock.invocationCallOrder[0]).toBeLessThan(m.read.mock.invocationCallOrder[0]);
});

it("judges an album by its own stories and carries the artist's while it has none", async () => {
  const album = { track: null, album: "Record" };
  m.read.mockResolvedValue(full);
  m.job.mockResolvedValue({ id: "j1", status: "done" });
  expect(await readStoriesRequest("a1", album)).toEqual({
    state: "none",
    jobId: "j1",
    stories: full.stories,
  });
  expect(m.read).toHaveBeenCalledWith("a1", album, "grouped");
  expect(m.job).toHaveBeenCalledWith("a1", album);
  m.job.mockResolvedValue(null);
  expect(await readStoriesRequest("a1", album)).toEqual({
    state: "not_started",
    stories: full.stories,
  });
  const withAlbum = { generating: false, stories: { ...full.stories, album: [story] } };
  m.read.mockResolvedValue(withAlbum);
  expect(await readStoriesRequest("a1", album)).toEqual({ state: "ready", ...withAlbum });
});

it("judges a song by the track's stories, and returns none of the artist's", async () => {
  const song = { track: "Song", album: "Record" };
  const lists = { track: [], album: [story], artist: [story, { ...story, kind: "discovery" }] };
  m.read.mockResolvedValue({ generating: true, stories: lists });
  m.job.mockResolvedValue({ id: "j1", status: "live" });
  expect(await readStoriesRequest("a1", song)).toEqual({
    state: "researching",
    jobId: "j1",
    stories: { track: [], album: [story], artist: [] },
  });
  m.read.mockResolvedValue({ generating: false, stories: { ...lists, track: [story] } });
  expect(await readStoriesRequest("a1", song)).toEqual({
    state: "ready",
    generating: false,
    stories: { track: [story], album: [story], artist: [] },
  });
});
