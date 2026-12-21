import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ job: vi.fn(), read: vi.fn() }));
vi.mock("@/lib/stories/latestArtistStoriesJob", () => ({ latestArtistStoriesJob: m.job }));
vi.mock("@/lib/stories/readArtistStories", () => ({ readArtistStories: m.read }));
const { readStoriesRequest } = await import("@/lib/stories/readStoriesRequest");

const story = { id: "s1", kind: "artist", headline: "H", text: "T" };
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
  expect(m.read).toHaveBeenCalledWith("a1", { track: null, album: null }, "grouped");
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
