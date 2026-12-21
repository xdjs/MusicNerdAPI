import { beforeEach, expect, it, vi } from "vitest";

const execute = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({ db: { execute } }));
const { songStoriesTold } = await import("../songStoriesTold");

beforeEach(() => execute.mockReset());

it("reads the artist's public song and album stories, and nothing malformed", async () => {
  execute.mockResolvedValue([
    { headline: "10cc erased the bossa nova version", text: "T" },
    { headline: 7, text: "bad row" },
  ]);
  expect(await songStoriesTold("10000000-0000-4000-8000-000000000001")).toEqual([
    { headline: "10cc erased the bossa nova version", text: "T" },
  ]);
  const statement = JSON.stringify(execute.mock.calls[0][0]);
  expect(statement).toContain("track_key is not null or stories.album_key is not null");
  expect(statement).toContain("'track', 'album'");
});
