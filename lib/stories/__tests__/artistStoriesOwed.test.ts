import { beforeEach, expect, it, vi } from "vitest";

const execute = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({ db: { execute } }));
const { artistStoriesOwed } = await import("@/lib/stories/artistStoriesOwed");

beforeEach(() => execute.mockReset());

it("is owed while the artist has no story of their own, whatever their songs have", async () => {
  execute.mockResolvedValue([]);
  expect(await artistStoriesOwed("10000000-0000-4000-8000-000000000001")).toBe(true);
  execute.mockResolvedValue([{ "?column?": 1 }]);
  expect(await artistStoriesOwed("10000000-0000-4000-8000-000000000001")).toBe(false);
  const statement = JSON.stringify(execute.mock.calls[0][0]);
  expect(statement).toContain("track_key is null and album_key is null");
  expect(statement).toContain("'artist', 'discovery'");
});
