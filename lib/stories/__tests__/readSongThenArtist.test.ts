import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ job: vi.fn(), read: vi.fn() }));
vi.mock("@/lib/stories/latestStoriesJob", () => ({ latestStoriesJob: m.job }));
vi.mock("@/lib/stories/readArtistStories", () => ({ readArtistStories: m.read }));
const { readSongThenArtist } = await import("@/lib/stories/readSongThenArtist");

const NONE = { track: null, album: null };
const SONG = { track: "Song", album: "Record" };
const story = (kind: string) => ({ id: kind, kind, headline: "H", text: "T" });
const lists = (track: string[], artist: string[]) => ({
  generating: false,
  stories: { track: track.map(story), album: [], artist: artist.map(story) },
});
/** Sets what each read finds: the song's lists, then the artist's own. */
const found = (song: ReturnType<typeof lists>, own = song) =>
  m.read.mockImplementation(async (_id, target) => (target.track ? song : own));
/** Sets each half's job. */
const jobs = (song: object | null, artist: object | null) =>
  m.job.mockImplementation(async (_id, target) => (target.track ? song : artist));

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  found(lists([], []));
  jobs(null, null);
});

it("returns the song's lists as the stories read does, discovery with the artist's", async () => {
  const view = lists(["track"], ["artist", "discovery"]);
  found(view);
  expect(await readSongThenArtist("a1", SONG)).toEqual({
    state: "ready",
    parts: { song: { state: "ready" }, artist: { state: "ready" } },
    ...view,
  });
  expect(m.read).toHaveBeenCalledWith("a1", SONG, "grouped");
  expect(m.read).toHaveBeenCalledWith("a1", NONE, "grouped");
  expect(m.job).toHaveBeenCalledWith("a1", SONG);
  expect(m.job).toHaveBeenCalledWith("a1", NONE);
});

it("says the artist is waiting while the song's job is the live one", async () => {
  jobs({ id: "j1", status: "live", own: true }, { id: "j1", status: "live", own: false });
  expect(await readSongThenArtist("a1", SONG)).toMatchObject({
    state: "researching",
    parts: { song: { state: "researching", jobId: "j1" }, artist: { state: "waiting" } },
  });
});

it("keeps researching over both while the artist follows a song that found nothing", async () => {
  jobs({ id: "j1", status: "done", own: true }, { id: "j2", status: "live", own: true });
  expect(await readSongThenArtist("a1", SONG)).toMatchObject({
    state: "researching",
    parts: { song: { state: "none", jobId: "j1" }, artist: { state: "researching", jobId: "j2" } },
  });
});

it("gives each half its own finished state", async () => {
  jobs({ id: "j1", status: "failed", own: true }, { id: "j2", status: "done", own: true });
  expect(await readSongThenArtist("a1", SONG)).toMatchObject({
    state: "failed",
    parts: { song: { state: "failed", jobId: "j1" }, artist: { state: "none", jobId: "j2" } },
  });
  jobs({ id: "j1", status: "done", own: true }, null);
  expect(await readSongThenArtist("a1", SONG)).toMatchObject({
    state: "none",
    parts: { song: { state: "none", jobId: "j1" }, artist: { state: "not_started" } },
  });
});

it("does not count a discovery story saved with the song as the artist's own", async () => {
  found(lists(["track"], ["discovery"]), lists([], []));
  expect((await readSongThenArtist("a1", SONG)).parts.artist).toEqual({ state: "not_started" });
});

it("marks a song that was not confirmed, and reads the artist alone", async () => {
  found(lists([], ["artist"]));
  expect(await readSongThenArtist("a1", NONE)).toMatchObject({
    state: "ready",
    parts: { song: { state: "unconfirmed" }, artist: { state: "ready" } },
  });
  expect(m.read).toHaveBeenCalledTimes(1);
  expect(m.job).toHaveBeenCalledTimes(1);
});

it("reads the jobs before the stories", async () => {
  await readSongThenArtist("a1", SONG);
  expect(Math.max(...m.job.mock.invocationCallOrder)).toBeLessThan(
    Math.min(...m.read.mock.invocationCallOrder),
  );
});
