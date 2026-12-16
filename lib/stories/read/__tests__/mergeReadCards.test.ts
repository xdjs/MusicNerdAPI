import { it, expect } from "vitest";
import { a, b, track, more } from "../../playback/__tests__/selectPlaybackFixture";
import { mergeReadCards } from "../mergeReadCards";
const source = { url: track.card.source.url, title: "Article" };
const saved = {
  card: { ...track.card, id: a, source },
  format: "standard" as const,
  createdAt: "2026-11-01",
  recordingId: null,
  releaseId: null,
};
const binding = {
  id: track.card.id,
  url: source.url,
  body: "Body",
  createdAt: "2026-12-01",
  origin: "edition" as const,
};
it("holds copies when the evidence is withdrawn or the story is pending", () => {
  const clone = {
    ...saved,
    card: {
      ...saved.card,
      text: " body  ",
      source: { ...source, url: source.url + "/?utm_source=client#about" },
    },
  };
  for (const origin of ["fact", "edition"] as const) {
    expect(mergeReadCards([clone], [], [{ ...binding, origin }])).toEqual([]);
  }
  expect(mergeReadCards([saved], [track], [binding]).map(s => s.card.id)).toEqual([track.card.id]);
});
it("does not collapse unrelated facts from the same original", () => {
  const different = { ...saved, card: { ...saved.card, id: b, text: "A second story" } };
  const cards = mergeReadCards([different, saved], [track, more], [binding]);
  expect(cards.map(s => s.card.id)).toContain(b);
  expect(cards.map(s => s.card.id)).toContain(more.card.id);
  expect(cards.map(s => s.card.id)).not.toContain(a);
});
it("holds a separate edition when a fact with matching wording is suspended", () => {
  const held = { ...binding, origin: "fact" as const, id: b };
  expect(mergeReadCards([], [track], [binding, held])).toEqual([]);
});
it("keeps the same ID in both approved formats and never sends excerpts", () => {
  const projected = mergeReadCards([], [track, { ...track, format: "compact" }], [binding]);
  expect(projected).toHaveLength(2);
  expect(projected[0].card.source).toEqual(source);
  expect(projected[0].card).not.toHaveProperty("artistId");
  expect(projected[0].card).not.toHaveProperty("scope");
});
it("shows one reviewed claim per format under the fact ID even when another edition is current", () => {
  const fact = { ...track, card: { ...track.card, id: b, text: "  Body  " } };
  const both = [binding, { ...binding, origin: "fact" as const, id: b }];
  for (const candidates of [
    [track, fact],
    [fact, track],
  ]) {
    const cards = mergeReadCards(
      [],
      [...candidates, ...candidates.map(e => ({ ...e, format: "compact" as const }))],
      both,
    );
    expect(cards.map(e => e.card.id)).toEqual([b, b]);
    expect(cards.map(e => e.format).sort()).toEqual(["compact", "standard"]);
  }
});
