import { expect, it, vi } from "vitest";
import { renderSql } from "@/lib/db/__tests__/renderSql";
import {
  a,
  b,
  recordingId,
  releaseId,
  matched,
} from "../../playback/__tests__/selectPlaybackFixture";
import { loadRecordingSubject } from "../loadRecordingSubject";
const rows = [a, b].map((artistId, i) => ({
  artistId,
  position: i + 1,
  recordingId,
  releaseId,
  active: true,
}));
it("accepts the second primary and never guesses an album", async () => {
  const execute = vi
    .fn()
    .mockResolvedValueOnce(rows)
    .mockResolvedValueOnce(rows.map(r => ({ ...r, releaseId: null })));
  expect(await loadRecordingSubject({ execute }, b, recordingId, releaseId)).toEqual(matched);
  expect(await loadRecordingSubject({ execute }, b, recordingId)).toEqual({
    ...matched,
    releaseId: null,
  });
  const text = renderSql(execute.mock.calls[0][0]).text;
  expect(text).toContain("p.withdrawn_at is null");
  expect(text).toContain("c.role='primary'");
  expect(text).toContain("c.valid_until>now()");
});
it("blocks nonprimaries, incomplete billing and contradictory releases", async () => {
  const execute = vi
    .fn()
    .mockResolvedValueOnce(rows)
    .mockResolvedValueOnce(rows.slice(1))
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([{ conflict: true }]);
  for (const id of [recordingId, b, a]) {
    expect((await loadRecordingSubject({ execute }, id, recordingId, releaseId)).match).toBe(
      "conflict",
    );
  }
});
it("requires an active placement even with a known artist", async () => {
  const execute = vi.fn().mockResolvedValue([]);
  expect((await loadRecordingSubject({ execute }, a, recordingId)).match).toBe("unresolved");
});
