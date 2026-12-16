import { expect, it } from "vitest";
import { extractArticleLinks } from "@/lib/pages/extractArticleLinks";
import { selectTrackOriginal } from "../selectTrackOriginal";
import { a, r, song } from "./fixture";
const verifiedAlbum = "https://dayone.bandcamp.com/album/rooms";
const track = "https://dayone.bandcamp.com/track/turn-again";
const html =
  '<a href="/track/not-it">Not it</a><a href="/track/turn-again">Turn Again</a><a href="/track/turn-again">info</a>';
const snapshot = {
  artistId: a,
  recordingId: r,
  verifiedAlbum,
  resolvedUrl: verifiedAlbum,
  links: extractArticleLinks(html, verifiedAlbum),
};
it("can inspect one linked, matching original from the existing public reader", () => {
  expect(selectTrackOriginal(song, snapshot)).toBe(track);
  expect(
    selectTrackOriginal({ ...song, recording: { id: r, title: "Turn Again (Live)" } }, snapshot),
  ).toBeNull();
  expect(selectTrackOriginal({ ...song, recording: null }, snapshot)).toBeNull();
});
it("doesn't invent URLs or follow redirects, alternatives, ambiguous names or another artist", () => {
  for (const change of [
    { resolvedUrl: "https://test.example/album/rooms" },
    { artistId: r },
    { recordingId: a },
    { links: [] },
    { links: [track + "-remix"] },
    { links: [track + "?action=download"] },
    { links: [track.replace("dayone", "dayonex")] },
    { links: [track.replace("dayone", "name@dayone")] },
    { links: [track, track.replace("turn-again", "turn--again")] },
    { links: Array(26).fill(track) },
  ]) {
    expect(selectTrackOriginal(song, { ...snapshot, ...change })).toBeNull();
  }
  expect(
    selectTrackOriginal(
      { ...song, artists: [{ id: a, name: "Day One", recordingConflict: true }] },
      snapshot,
    ),
  ).toBeNull();
});
it("keeps apostrophes and Latin accent variants as one link lead without removing guests or versions", () => {
  const candidate = (title: string, ...names: string[]) =>
    selectTrackOriginal(
      { ...song, recording: { id: r, title } },
      { ...snapshot, links: names.map(s => "https://dayone.bandcamp.com/track/" + s) },
    );
  expect(candidate("Didn’t You Say", "didnt-you-say")).toBe(
    "https://dayone.bandcamp.com/track/didnt-you-say",
  );
  expect(candidate("Turn Again (feat. RENÉE)", "turn-again-feat-renee")).toBe(
    "https://dayone.bandcamp.com/track/turn-again-feat-renee",
  );
  expect(candidate("Turn Again (feat. RENÉE)", "turn-again")).toBeNull();
  expect(candidate("Turn Again (feat. RENÉE)", "turn-again-feat-renee-dub")).toBeNull();
  expect(
    candidate("Turn Again (feat. RENÉE)", "turn-again-feat-renee", "turn-again-feat-renee-"),
  ).toBeNull();
  expect(candidate("Won't", "won-t", "wont")).toBeNull();
});
