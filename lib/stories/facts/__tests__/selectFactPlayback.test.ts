import { expect, it } from "vitest";
import { selectFactPlayback } from "../selectFactPlayback";
import { playbackSchema } from "../../playback/schemas";
import { row, active } from "./fixture";
const subject = {
  match: "recording" as const,
  artistIds: [row.artistId],
  recordingId: row.recordingId,
  releaseId: null,
};
const track = { provider: "apple", id: "101" };
const credit = {
  id: row.id,
  artistId: row.artistId,
  recordingId: row.recordingId,
  roleAsPrinted: active.roleAsPrinted,
  recordingTitle: row.subjectTitle,
  creditedAs: active.creditedAs,
  sourceUrl: active.sourceUrl,
};
const inventory = { editions: [], credits: [credit] };
it("a separate opt-in byline cannot erase a missing story or leak to a legacy client", () => {
  const input = playbackSchema.parse({ track, includeCredit: true, kinds: ["track"] });
  expect(selectFactPlayback(input, subject, inventory)).toMatchObject({
    credit,
    stories: [],
    coverage: [{ state: "missing", kind: "track" }],
  });
  expect(
    selectFactPlayback(playbackSchema.parse({ track }), subject, inventory),
  ).not.toHaveProperty("credit");
  for (const changes of [{ seen: [row.id] }, { requireImage: true }])
    expect(selectFactPlayback({ ...input, ...changes }, subject, inventory).credit).toBeNull();
  for (const body of [
    { artist: { provider: "apple", id: "1" } },
    { track, kinds: ["artist"] },
    { track, confidence: 1 },
  ]) {
    expect(playbackSchema.safeParse({ ...body, includeCredit: true }).success).toBe(false);
  }
});
