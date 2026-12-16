import { it, expect } from "vitest";
import { presentTitleStories } from "../presentTitleStories";
import { readQuerySchema } from "../schemas";
import { artist, track, more } from "../../playback/__tests__/selectPlaybackFixture";
const cards = [artist, track, more].map((e, i) => ({
  ...e,
  createdAt: "2026-10-01",
  card: { ...e.card, imageUrl: i ? "https://image.example/1" : null },
}));
const compact = {
  ...cards[0],
  format: "compact" as const,
  card: { ...artist.card, headline: "Short" },
};
it("preserves all standard editions in order unless a control is requested", () => {
  const list = [...cards, compact];
  expect(presentTitleStories(list)).toEqual(cards.map(c => c.card));
  const options = readQuerySchema.parse({
    kinds: "track,artist",
    requireImage: "true",
    limit: "1",
  });
  expect(presentTitleStories(list, options)).toEqual([cards[1].card]);
  expect(presentTitleStories(list, readQuerySchema.parse({ format: "compact" }))).toEqual([
    compact.card,
  ]);
  expect(
    presentTitleStories(list, readQuerySchema.parse({ format: "compact", seen: artist.card.id })),
  ).toEqual([]);
});
