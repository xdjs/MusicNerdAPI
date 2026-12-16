import { expect, it } from "vitest";
import { reviewRecordingReferences } from "../reviewRecordingReferences";
import { song, page, post, r } from "./fixture";
import { rankStoryEvidence } from "../rankStoryEvidence";

it("routes alternate versions to private inspection instead of silently changing the kind to artist", () => {
  for (const row of [
    {
      ...page,
      heading: "Turn Again (Acoustic)",
      document: "In Turn Again the instruments were all unplugged in the studio.",
    },
    {
      ...page,
      heading: "Turn Again",
      document: "Day One made Turn Again (DJ Two remix) with a different bassist.",
    },
    { ...post, document: "Our instrumental version of Turn Again used live strings this time." },
    { ...post, document: "Turn Again (Stripped)" },
  ]) {
    expect(rankStoryEvidence(song, [row])).toEqual([]);
    expect(reviewRecordingReferences(song, [row])).toMatchObject([
      { reason: "version", url: row.url },
    ]);
  }
  const guestTrack = { ...song, recording: { id: r, title: "Turn Again (feat. Red Pencil)" } };
  const cut = {
    ...page,
    heading: "Turn Again - Instrumental version",
    document: "Day One has a second instrumental here, released on Friday.",
  };
  expect(reviewRecordingReferences(guestTrack, [cut])).toMatchObject([{ reason: "version" }]);
  expect(rankStoryEvidence(guestTrack, [cut])).toEqual([]);
});
it("keeps a page about an original away from a requested version even when a later sentence names the version", () => {
  const songWithCut = { ...song, recording: { id: r, title: "Turn Again (Radio Edit)" } };
  const mixed = {
    ...page,
    document:
      "The acoustic version of Turn Again by Day One used a mandolin. No details for Turn Again (Radio Edit).",
  };
  expect(rankStoryEvidence(songWithCut, [mixed])).toEqual([]);
  expect(reviewRecordingReferences(songWithCut, [mixed])).toMatchObject([{ reason: "version" }]);
  const original = {
    ...page,
    document: "Turn Again by Day One was written on a tour bus in its first week.",
  };
  expect(reviewRecordingReferences(songWithCut, [original])).toMatchObject([{ reason: "version" }]);
  expect(rankStoryEvidence(songWithCut, [original])).toEqual([]);
});
it("keeps a partial-name collision out of the writer even on an approved account", () => {
  const t = { ...song, recording: { id: r, title: "Pain" } };
  const row = {
    ...page,
    heading: "T-Pain talks about his family",
    document: "In a new interview, Pain described making the first recording.",
  };
  expect(rankStoryEvidence(t, [row])).toEqual([]);
  expect(reviewRecordingReferences(t, [row])).toMatchObject([{ reason: "boundary" }]);
});
