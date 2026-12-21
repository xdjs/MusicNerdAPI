import { beforeEach, expect, it, vi } from "vitest";
import type { SQL } from "drizzle-orm";
import { renderSql } from "@/lib/db/__tests__/renderSql";

const execute = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({ db: { execute } }));
const { latestStoriesJob } = await import("@/lib/stories/latestStoriesJob");

const id = (n: number) => `20000000-0000-4000-8000-00000000000${n}`;
const NONE = { track: null, album: null };
const rows = [
  { id: id(1), status: "done", track: "Song (feat. Guest)", album: null },
  { id: id(2), status: "failed", track: null, album: "The  Record" },
  { id: id(3), status: "done", track: null, album: null },
];
beforeEach(() => execute.mockReset().mockResolvedValue(rows));

it("asks for the live job first, then finished jobs inside their cool-offs", async () => {
  await latestStoriesJob("a1", NONE);
  const { text, params } = renderSql(execute.mock.calls[0][0] as SQL);
  expect(text).toMatch(/status = 'done' and created_at > now\(\) - interval '30 days'/);
  expect(text).toMatch(/status = 'failed' and updated_at > now\(\) - interval '24 hours'/);
  expect(text).toMatch(/order by \(status in \('pending', 'running'\)\) desc, created_at desc/);
  expect(params).toEqual(["a1", "stories_generate"]);
});

it("answers each target from its own job", async () => {
  expect(await latestStoriesJob("a1", NONE)).toEqual({ id: id(3), status: "done", own: true });
  expect(await latestStoriesJob("a1", { track: null, album: "the record" })).toEqual({
    id: id(2),
    status: "failed",
    own: true,
  });
  // A song is the same however it is decorated, and whatever album is named beside it.
  expect(await latestStoriesJob("a1", { track: "SONG", album: "The Record" })).toEqual({
    id: id(1),
    status: "done",
    own: true,
  });
  expect(await latestStoriesJob("a1", { track: "Other", album: null })).toBeNull();
  expect(await latestStoriesJob("a1", { track: null, album: "Other" })).toBeNull();
});

it("returns a live job about something else only when the target has no job of its own", async () => {
  const live = { id: id(4), status: "live", track: "Song", album: null };
  execute.mockResolvedValue([live, ...rows]);
  // The artist's own finished job still answers for the artist while a song is researched.
  expect(await latestStoriesJob("a1", NONE)).toEqual({ id: id(3), status: "done", own: true });
  expect(await latestStoriesJob("a1", { track: null, album: "Other" })).toEqual({
    id: id(4),
    status: "live",
    own: false,
  });
  expect(await latestStoriesJob("a1", { track: "song", album: null })).toEqual({
    id: id(4),
    status: "live",
    own: true,
  });
});

it("returns null with no job, and skips a row that is not a job", async () => {
  execute.mockResolvedValueOnce([]);
  expect(await latestStoriesJob("a1", NONE)).toBeNull();
  execute.mockResolvedValueOnce([{ id: "nope", status: "odd" }, rows[2]]);
  expect(await latestStoriesJob("a1", NONE)).toEqual({ id: id(3), status: "done", own: true });
});
