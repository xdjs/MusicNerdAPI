import { expect, it } from "vitest";
import { groupStoriesByScope } from "../groupStoriesByScope";
import type { Story } from "../types";

const card = (id: string, kind: Story["kind"], text = id): Story => ({
  id,
  kind,
  headline: "Headline " + id,
  text,
  source: { url: "https://example.org/interview", title: "Interview" },
  cta: null,
  imageUrl: null,
});
it("uses the best scope once and keeps separate details from the same interview", () => {
  const song = card("a", "track", "A  real detail.");
  const second = card("b", "track");
  const other = card("c", "discovery");
  const result = groupStoriesByScope([
    { level: "artist", story: card("d", "artist", "A real detail.") },
    { level: "track", story: song },
    { level: "track", story: second },
    { level: "album", story: card("a", "album") },
    { level: "album", story: other },
  ]);
  expect(result).toEqual({ track: [song, second], album: [], artist: [other] });
});
it("never relabels an unsupported track, promotional link or misplaced album as a fact", () => {
  expect(
    groupStoriesByScope([
      { level: "artist", story: card("e", "track") },
      { level: "track", story: card("f", "album") },
      { level: "artist", story: card("g", "support") },
    ]),
  ).toEqual({ track: [], album: [], artist: [] });
});
it("retains discovery even when none of the three subjects has a direct story", () => {
  const guest = card("j", "discovery");
  expect(groupStoriesByScope([{ level: "track", story: guest }])).toEqual({
    track: [],
    album: [],
    artist: [guest],
  });
});
