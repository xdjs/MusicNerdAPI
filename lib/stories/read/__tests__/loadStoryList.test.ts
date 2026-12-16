import { beforeEach, it, expect, vi } from "vitest";
import {
  a,
  b,
  matched,
  make,
  more,
  artist,
  album,
  track,
  direct,
  broad,
} from "../../playback/__tests__/selectPlaybackFixture";
import { loadStoryList } from "../loadStoryList";
const m = vi.hoisted(() => ({ inventory: vi.fn(), bindings: vi.fn(), saved: vi.fn() }));
vi.mock("../../facts/loadStoryInventory", () => ({ loadStoryInventory: m.inventory }));
vi.mock("../loadReviewBindings", () => ({ loadReviewBindings: m.bindings }));
vi.mock("../loadSavedStories", () => ({ loadSavedStories: m.saved }));
const support = {
  ...artist,
  card: {
    ...artist.card,
    id: b,
    kind: "support",
    source: null,
    cta: { label: "Ticket", url: "https://label.example/show" },
  },
};
const tx = { execute: vi.fn() };
beforeEach(() => {
  vi.clearAllMocks();
  m.saved.mockResolvedValue([support, { ...track, card: { ...track.card, id: a } }]);
  m.inventory.mockResolvedValue({ editions: [track, album, artist, direct, broad], credits: [] });
  m.bindings.mockResolvedValue([]);
});
it("allows support in a recording request without promoting unbound rows by title", async () => {
  const { cards } = await loadStoryList(tx, a, matched, null);
  expect(cards.map(c => c.card.id)).toEqual(
    expect.arrayContaining([
      b,
      artist.card.id,
      track.card.id,
      direct.card.id,
      broad.card.id,
      album.card.id,
    ]),
  );
  expect(cards.map(c => c.card.id)).not.toContain(a);
  expect(m.bindings).toHaveBeenCalledWith(
    tx,
    [a, b],
    expect.arrayContaining([track.card.source.url]),
  );
});
it("selects the exact level before title fallback", async () => {
  const { cards } = await loadStoryList(
    tx,
    b,
    { ...matched, artistIds: [b] },
    { track: "One", album: null },
  );
  expect(cards.map(c => c.card.id)).toContain(track.card.id);
  expect(cards.map(c => c.card.id)).not.toContain(artist.card.id);
  expect(cards.map(c => c.card.id)).not.toContain(album.card.id);
});
it("reads the initial baseline without catalog queries", async () => {
  const { cards } = await loadStoryList(tx, b, null, { track: null, album: null });
  expect(cards).toHaveLength(2);
  expect(m.inventory).not.toHaveBeenCalled();
  expect(m.bindings).not.toHaveBeenCalled();
});

it("alternates artist stories by billing on exact playback without changing title/profile order", async () => {
  const newest = make("artist", 8, "artist", b);
  const older = make("artist", 7, "artist", b);
  const lineup = [newest, older, artist, more];
  m.saved.mockResolvedValue([]);
  m.inventory.mockResolvedValue({ editions: lineup, credits: [] });
  m.bindings.mockResolvedValue(
    lineup.map(({ card }, i) => ({
      id: card.id,
      url: card.source.url,
      body: card.text,
      origin: "fact",
      createdAt: new Date(9000 - i * 1000).toISOString(),
    })),
  );
  const playback = await loadStoryList(tx, b, matched, null);
  expect(playback.cards.map(c => c.card.id)).toEqual(
    [artist, newest, more, older].map(c => c.card.id),
  );
  for (const row of playback.cards) {
    expect(row.card).not.toHaveProperty("artistId");
    expect(row.card.source).not.toHaveProperty("citation");
  }
  const profile = await loadStoryList(tx, b, matched, { track: null, album: null });
  expect(profile.cards.map(c => c.card.id)).toEqual(lineup.map(c => c.card.id));
});
