import { beforeEach, expect, it, vi } from "vitest";
import type { SQL } from "drizzle-orm";
import { renderSql } from "@/lib/db/__tests__/renderSql";
import type { NewStory } from "@/lib/stories/generate/types";

const execute = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({ db: { execute } }));
const { saveFirstStory } = await import("@/lib/stories/generate/saveFirstStory");

const story: NewStory = {
  kind: "artist",
  headline: "H",
  text: "T",
  sourceUrl: "https://a.example/1",
  sourceTitle: "S",
  imageUrl: "https://img.example/1.jpg",
  ctaLabel: null,
  ctaUrl: null,
};
const id = "11111111-2222-4333-8444-555555555555";
beforeEach(() => execute.mockReset());

it("adds one story only while the artist has none, and leaves the job running", async () => {
  execute.mockResolvedValueOnce([{ id }]);
  expect(await saveFirstStory("a1", story)).toBe(id);
  expect(execute).toHaveBeenCalledTimes(1);
  const { text, params } = renderSql(execute.mock.calls[0][0] as SQL);
  expect(text).toMatch(/^insert into stories/);
  expect(text).toMatch(/::int = \(\s*select count\(\*\) from stories where/);
  // Counted at the artist's own level: a song's stories never count against it.
  expect(text).toMatch(/track_key is null and album_key is null and kind <> 'support'/);
  expect(text).not.toMatch(/artist_research_jobs|delete/i);
  expect(params).toEqual(expect.arrayContaining(["a1", "artist", "H", "https://a.example/1"]));
});

it("saves a song's first story under the song, counted among that song's stories only", async () => {
  execute.mockResolvedValueOnce([{ id }]);
  const song = { track: "I'm Not In Love", album: null };
  expect(await saveFirstStory("a1", { ...story, kind: "track" }, 1, song)).toBe(id);
  const { text, params } = renderSql(execute.mock.calls[0][0] as SQL);
  expect(text).toMatch(/artist_id, track_title, track_key, album_title, album_key/);
  expect(text).toMatch(/from stories where artist_id = .* and track_key = /);
  expect(params).toEqual(expect.arrayContaining(["I'm Not In Love", "track", 1]));
});

it("returns nothing when another story got there first", async () => {
  execute.mockResolvedValueOnce([]);
  expect(await saveFirstStory("a1", story)).toBeNull();
});
