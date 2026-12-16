import { expect, it } from "vitest";
import { rankStoryEvidence } from "../rankStoryEvidence";
import { song, page, post, session, album, r, a } from "./fixture";

it("keeps artist and album sources but puts a matching recording ahead of them across primary billing", () => {
  const p = rankStoryEvidence(song, [page, album, {}, post, session, post]);
  expect(p.map(s => s.index)).toEqual([1, 2, 3, 4]);
  expect(p.map(s => s.attribution)).toEqual([
    "shared_caption",
    "video_description",
    "page",
    "page",
  ]);
  expect(p.map(s => s.lead)).toEqual(["recording", "recording", "release", "artist"]);
  expect(p[0].artistId).toBe(post.artistId);
  expect(p[0].passage).toBe(post.document);
  expect(p[0]).not.toHaveProperty("document");
});
it("treats punctuation, apostrophes and hashtag titles as leads and avoids substring matches", () => {
  const t = { ...song, recording: { id: r, title: "Kill ’Em" } };
  for (const s of ["KILL EM", "KILL 'EM!", "#killem", "#kill_em", "Kill ’em"]) {
    expect(
      rankStoryEvidence(t, [
        { ...post, document: "Yesterday we showed the stem player for " + s + " to the audience." },
      ])[0].lead,
      s,
    ).toBe("recording");
  }
  for (const s of ["kill Emily", "skill em", "#killem2", "killem", "a different title"]) {
    expect(
      rankStoryEvidence(t, [
        { ...post, document: "Yesterday we showed the stem player for " + s + " to the audience." },
      ])[0].lead,
      s,
    ).toBe("artist");
  }
});
it("preserves passage boundaries around a late hit, excludes unrelated rows and never inserts a Lore citation", () => {
  const long = {
    ...page,
    document:
      "Very long introduction here. ".repeat(155) +
      session.document +
      " Young artists. ".repeat(100),
  };
  const picked = rankStoryEvidence(song, [
    undefined,
    { ...post, artistId: r },
    { ...page, url: "https://open.spotify.com/a" },
    { ...page, id: r, document: "too short" },
    long,
    { ...session, url: "javascript:void(0)" },
  ]);
  expect(picked).toHaveLength(1);
  expect(picked[0].passage).toContain("harmonium");
  expect(picked[0].passage.length).toBeLessThanOrEqual(1600);
  expect(long.document.includes(picked[0].passage)).toBe(true);
});
it("preserves room for artist context and a separate source when a post has many duplicates", () => {
  const lots = Array.from({ length: 30 }, (_, i) => ({
    ...post,
    id: "60000000-0000-4000-8000-" + String(i).padStart(12, "0"),
    url: post.url + i + "/",
    document: post.document + " Number " + i,
  }));
  // Use a valid permalink for every distinct post.
  const input = lots.map((p, i) => ({ ...p, url: "https://www.instagram.com/p/A" + i + "/" }));
  const ranked = rankStoryEvidence(song, [...input, page, album]);
  expect(ranked.length).toBeLessThanOrEqual(8);
  expect(ranked.some(e => e.id === page.id)).toBe(true);
  expect(ranked.some(e => e.id === album.id)).toBe(true);
  expect(
    rankStoryEvidence(song, [page, { ...page, artistId: a, revision: "b".repeat(64) }]),
  ).toEqual([]);
});
it("does not call a small extract proof or inherit an unresolved artist", () => {
  const artist = { artists: [{ id: a, name: "Day One" }], recording: null, release: null };
  expect(rankStoryEvidence(artist, [post, session, album]).map(s => s.lead)).toEqual([
    "artist",
    "artist",
  ]);
  expect(rankStoryEvidence(song, [{ ...page, document: "    ".repeat(80) }])).toEqual([]);
  expect(rankStoryEvidence(song, [{ ...page, document: "f".repeat(10100) }])).toEqual([]);
});
it("holds same-title evidence for an ambiguous primary without suppressing the other primary", () => {
  const subject = {
    ...song,
    artists: [{ ...song.artists[0], recordingConflict: true }, song.artists[1]],
  };
  const ranks = rankStoryEvidence(subject, [page, session, post]);
  expect(ranks.map(r => r.id)).toEqual([post.id, page.id]);
});

it("deprioritization cannot hide a conflicting short copy of the same source", () => {
  expect(rankStoryEvidence(song, [page, { ...page, document: "too short" }])).toEqual([]);
});
