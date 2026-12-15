import { expect, it, vi } from "vitest";
import { readGroupedTitles } from "../read/readGroupedTitles";
import { readQuerySchema } from "../read/schemas";
vi.mock("../read/hasStoryReviews", () => ({ hasStoryReviews: async () => false }));
const execute = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({
  db: { execute, transaction: (run: (tx: unknown) => unknown) => run({ execute }) },
}));

it("drops one malformed row without dropping a sibling or exposing raw columns", async () => {
  const ok = {
    id: "a",
    kind: "artist",
    headline: "Named artist",
    text: "Story",
    source_url: "https://example.org",
    source_title: "Article",
    image_url: null,
    cta_label: null,
    cta_url: null,
    created_at: "2026-12-15T00:00:00Z",
    track_key: null,
    album_key: null,
  };
  execute
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([
      { ...ok, id: "b", text: { private: "never" } },
      { ...ok, id: "c", track_key: 4, text: "Invalid key" },
      { ...ok, id: "d", source_url: null, text: "Uncited" },
      ok,
    ]);
  const result = await readGroupedTitles("a", readQuerySchema.parse({ groupBy: "scope" }));
  expect(result.stories).toMatchObject({ track: [], album: [], artist: [{ id: "a" }] });
  expect(JSON.stringify(result)).not.toMatch(/private|article_id|track_key/);
});
