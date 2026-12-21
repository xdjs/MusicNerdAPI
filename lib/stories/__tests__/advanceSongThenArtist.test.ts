import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ read: vi.fn(), limit: vi.fn(), queue: vi.fn() }));
vi.mock("@/lib/stories/readSongThenArtist", () => ({ readSongThenArtist: m.read }));
vi.mock("@/lib/stories/storyResearchLimitReached", () => ({
  storyResearchLimitReached: m.limit,
}));
vi.mock("@/lib/stories/queueStoriesGenerate", () => ({ queueStoriesGenerate: m.queue }));
const { advanceSongThenArtist } = await import("@/lib/stories/advanceSongThenArtist");

const SONG = { track: "Song", album: "Record" };
const credits = vi.fn(async () => ["o1", "a1"]);
const poster = { song: true, credits };
const stands = (state: string, song: object, artist: object) =>
  m.read.mockResolvedValue({ state, parts: { song, artist }, generating: false, stories: {} });
const NEW = { state: "not_started" };

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  credits.mockClear();
  m.limit.mockResolvedValue(false);
  m.queue.mockResolvedValue({ jobId: "j9", alreadyRunning: false });
  vi.spyOn(console, "info").mockImplementation(() => {});
});

it("starts the song first, alone, and leaves the artist waiting", async () => {
  stands("not_started", NEW, NEW);
  expect(await advanceSongThenArtist("a1", SONG, poster)).toMatchObject({
    state: "researching",
    generating: true,
    parts: { song: { state: "researching", jobId: "j9" }, artist: { state: "waiting" } },
  });
  expect(m.queue).toHaveBeenCalledTimes(1);
  expect(m.queue).toHaveBeenCalledWith("a1", { track: "Song", album: null }, [], true);
  expect(credits).not.toHaveBeenCalled();
});

it.each([
  ["found nothing", { state: "none", jobId: "j1" }],
  ["failed", { state: "failed", jobId: "j1" }],
  ["has stories", { state: "ready" }],
  ["was not confirmed", { state: "unconfirmed" }],
])("starts the artist, with the song's credit, once the song %s", async (_why, song) => {
  stands("none", song, NEW);
  expect(await advanceSongThenArtist("a1", SONG, poster)).toMatchObject({
    state: "researching",
    parts: { song, artist: { state: "researching", jobId: "j9" } },
  });
  expect(m.queue).toHaveBeenCalledWith("a1", undefined, ["o1", "a1"]);
});

it("starts nothing while anything is running or waiting", async () => {
  stands("researching", { state: "researching", jobId: "j1" }, { state: "waiting" });
  await advanceSongThenArtist("a1", SONG, poster);
  expect(m.queue).not.toHaveBeenCalled();
  expect(m.limit).not.toHaveBeenCalled();
});

it("starts nothing once both are settled, inside their cool-offs", async () => {
  stands("none", { state: "none", jobId: "j1" }, { state: "failed", jobId: "j2" });
  expect(await advanceSongThenArtist("a1", SONG, poster)).toMatchObject({ state: "none" });
  expect(m.queue).not.toHaveBeenCalled();
});

it("never starts a song for a caller who did not confirm it, but does start the artist", async () => {
  stands("not_started", NEW, NEW);
  await advanceSongThenArtist("a1", SONG, { song: false, credits });
  expect(m.queue).toHaveBeenCalledTimes(1);
  expect(m.queue).toHaveBeenCalledWith("a1", undefined, ["o1", "a1"]);
});

it("at the cap returns the stories there are, or null with none", async () => {
  m.limit.mockResolvedValue(true);
  stands("ready", { state: "ready" }, NEW);
  expect(await advanceSongThenArtist("a1", SONG, poster)).toMatchObject({
    state: "ready",
    parts: { artist: NEW },
  });
  stands("none", { state: "none", jobId: "j1" }, NEW);
  expect(await advanceSongThenArtist("a1", SONG, poster)).toBeNull();
  expect(m.queue).not.toHaveBeenCalled();
});
