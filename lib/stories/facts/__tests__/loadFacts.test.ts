import { expect, it, vi } from "vitest";
import { loadFacts } from "../loadFacts";
import { row, current, credit } from "./fixture";
const subject = {
  match: "recording" as const,
  artistIds: [row.artistId],
  recordingId: row.recordingId,
  releaseId: null,
};
it("uses current evidence, avoids private fields and isolates a malformed saved proposal", async () => {
  const execute = vi
    .fn()
    .mockResolvedValueOnce([{}, row, { ...credit, lastReport: "hidden" }])
    .mockResolvedValueOnce([{}, { ...current, proofKey: row.id }]);
  const list = await loadFacts({ execute }, { scope: "playback", subject });
  expect(list.entries[0]?.edition?.card.text).toBe(row.packet.draft.body);
  expect(list.entries[1]?.credit?.roleAsPrinted).toBe("Producer");
  expect(JSON.stringify(list)).not.toContain("hidden");
  expect(execute).toHaveBeenCalledTimes(2);
});
it("paginates over raw rows so a bad record cannot shift the inbox cursor", async () => {
  const execute = vi.fn().mockResolvedValueOnce([{ ...row, packet: {} }, credit]);
  const list = await loadFacts({ execute }, { scope: "inbox", admin: true, limit: 1, view: "all" });
  expect(list).toMatchObject({ entries: [], nextBefore: row.id });
});
it("only an admin can see the last report in the inbox", async () => {
  for (const admin of [true, false]) {
    const execute = vi.fn().mockResolvedValueOnce([{ ...credit, lastReport: "correction" }]);
    const list = await loadFacts(
      { execute },
      { scope: "inbox", admin, artistId: row.artistId, limit: 5, view: "all" },
    );
    expect(JSON.stringify(list).includes("correction")).toBe(admin);
  }
  await expect(
    loadFacts({ execute: vi.fn() }, { scope: "inbox", admin: false, limit: 1, view: "all" }),
  ).rejects.toThrow();
});
it("never treats overfull data as complete playback coverage", async () => {
  const execute = vi.fn().mockResolvedValueOnce(Array(513).fill(row));
  await expect(loadFacts({ execute }, { scope: "playback", subject })).rejects.toThrow();
});
