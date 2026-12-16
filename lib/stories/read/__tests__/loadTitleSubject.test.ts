import { expect, it, vi } from "vitest";
import { renderSql } from "@/lib/db/__tests__/renderSql";
import { a, b, recordingId, releaseId } from "../../playback/__tests__/selectPlaybackFixture";
import { loadTitleSubject } from "../loadTitleSubject";
const target = { track: "  Turn    Again ", album: null };
it("only binds an unambiguous reviewed title within this artist", async () => {
  const row = { recordingId, releaseId: null };
  const execute = vi
    .fn()
    .mockResolvedValueOnce([row])
    .mockResolvedValueOnce([{ ...row, artistId: a, position: 1, active: true }])
    .mockResolvedValueOnce([row, { recordingId: b, releaseId: null }])
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([{ recordingId: null, releaseId }]);
  const read = () => loadTitleSubject({ execute }, a, target);
  expect(await read()).toMatchObject({ recordingId, artistIds: [a] });
  expect(renderSql(execute.mock.calls[0][0]).params).toContain("turn again");
  expect((await read()).recordingId).toBeNull();
  expect((await read()).recordingId).toBeNull();
  expect(await loadTitleSubject({ execute }, a, { track: null, album: "Rooms" })).toMatchObject({
    recordingId: null,
    releaseId,
  });
});
it("does not touch the catalog for artist-only reads", async () => {
  const execute = vi.fn();
  expect(await loadTitleSubject({ execute }, a, { track: null, album: null })).toEqual({
    match: "artist",
    artistIds: [a],
    recordingId: null,
    releaseId: null,
  });
  expect(execute).not.toHaveBeenCalled();
});
it("retains order and exact recording scope when either primary requests the title", async () => {
  const bound = { recordingId, releaseId: null };
  const people = [a, b].map((artistId, i) => ({
    ...bound,
    artistId,
    position: i + 1,
    active: true,
  }));
  for (const path of [a, b]) {
    const execute = vi.fn().mockResolvedValueOnce([bound]).mockResolvedValueOnce(people);
    const result = await loadTitleSubject({ execute }, path, target);
    expect(result).toEqual({ ...bound, match: "recording", artistIds: [a, b] });
    expect(execute).toHaveBeenCalledTimes(2);
  }
  for (const incomplete of [
    [people[1]],
    [],
    [people[0], { ...people[1], active: false }],
    [{ ...people[0], artistId: b }],
  ]) {
    const execute = vi.fn().mockResolvedValueOnce([bound]).mockResolvedValueOnce(incomplete);
    expect(await loadTitleSubject({ execute }, a, target)).toEqual({
      recordingId: null,
      releaseId: null,
      match: "artist",
      artistIds: [a],
    });
  }
});
