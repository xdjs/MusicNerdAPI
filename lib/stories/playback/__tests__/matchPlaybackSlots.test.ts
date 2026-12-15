import { expect, it } from "vitest";
import { matchPlaybackSlots } from "../matchPlaybackSlots";
import type { PlaybackKind } from "../types";

const kinds: PlaybackKind[] = ["artist", "track", "discovery"];
const pair = (kind: PlaybackKind, page: number) => ({
  kind,
  id: kind + page,
  source: { url: "https://press.example/" + page },
});
const artist = pair("artist", 1),
  other = pair("artist", 2),
  track = pair("track", 1),
  third = pair("discovery", 3);
it("keeps the requested order while reserving a scarce page", () => {
  expect(matchPlaybackSlots([artist, other, track, third], kinds, 3)).toEqual([
    other,
    track,
    third,
  ]);
  expect(matchPlaybackSlots([artist, other, track, third], kinds, 1)).toEqual([artist]);
  expect(matchPlaybackSlots([artist, track, third], kinds, 2)).toEqual([artist, third]);
  expect(matchPlaybackSlots([artist, other, track, pair("track", 3)], kinds, 2)).toEqual([
    artist,
    pair("track", 3),
  ]);
});
it("does not use two tracked links, identical story IDs or the same page across rounds", () => {
  const repeat = { ...other, source: { url: "https://www.press.example/1/?utm_source=post" } };
  expect(matchPlaybackSlots([artist, repeat], ["artist", "artist"], 2)).toEqual([artist]);
  expect(
    matchPlaybackSlots([artist, { ...other, id: artist.id }], ["artist", "artist"], 2),
  ).toEqual([artist]);
  expect(matchPlaybackSlots([artist, other], ["artist", "artist"], 2, [track])).toEqual([other]);
});
it("achieves the largest first round on all 512 three-kind, three-source inventories", () => {
  const pool = kinds.flatMap(k => [0, 1, 2].map(p => pair(k, p)));
  for (let mask = 0; mask < 512; mask++) {
    const menu = pool.filter((_, i) => mask & (1 << i));
    const orders = kinds.map(k => [null, ...menu.filter(item => item.kind === k)]);
    let largest = 0;
    for (const x of orders[0])
      for (const y of orders[1])
        for (const z of orders[2]) {
          const pages = [x, y, z].filter(item => item !== null).map(item => item.source.url);
          if (new Set(pages).size === pages.length) largest = Math.max(largest, pages.length);
        }
    for (const cap of [1, 2, 3]) {
      const chosen = matchPlaybackSlots(menu, kinds, cap);
      expect(chosen, "inventory " + mask).toHaveLength(Math.min(largest, cap));
      expect(new Set(chosen.map(x => x.source.url)).size).toBe(chosen.length);
      expect(new Set(chosen.map(x => x.kind)).size).toBe(chosen.length);
    }
  }
});
it("distinguishes support links when a source is absent", () => {
  const support = {
    kind: "support" as const,
    id: "s1",
    source: null,
    cta: { label: "Tour", url: "https://label.example/show" },
  };
  const another = { ...support, id: "s2" };
  expect(matchPlaybackSlots([support, another], ["support", "support"], 2)).toEqual([support]);
});
