import { it, expect, vi, beforeEach } from "vitest";
import { stageFactVersion } from "../stageFactVersion";
import { row, profile, packet, credit } from "./fixture";
const { execute, transaction } = vi.hoisted(() => ({ execute: vi.fn(), transaction: vi.fn() }));
vi.mock("@/lib/db/db", () => ({ db: { transaction } }));
const proposal = {
  factId: row.id,
  versionId: row.versionId,
  previousRevision: 0,
  artistId: row.artistId,
  subjects: [],
  releaseId: null,
  recordingId: row.recordingId,
  validUntil: row.validUntil,
  packet,
};
beforeEach(() => {
  execute.mockReset();
  transaction.mockReset().mockImplementation(fn => fn({ execute }));
});
it("does not accept a client score, second artist inferred from billing, unrelated work or expired proof", async () => {
  for (const patch of [
    { score: 1 },
    { displayCleared: true },
    { artistId: profile },
    { recordingId: profile },
    { subjects: [profile, profile] },
    { subjects: [proposal.artistId] },
    { validUntil: "2000-01-01T00:00:00.000Z" },
    { previousRevision: -1 },
    { packet: { ...credit.packet, entry: { ...credit.activeCredit, linkedArtistId: profile } } },
  ]) {
    expect(await stageFactVersion({ ...proposal, ...patch })).toBe("invalid");
  }
  expect(transaction).not.toHaveBeenCalled();
});
it("only records an immutable input in the private worker transaction", async () => {
  execute
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([{ id: proposal.versionId }]);
  expect(await stageFactVersion(proposal)).toBe("staged");
  expect(transaction).toHaveBeenCalledTimes(1);
  expect(execute).toHaveBeenCalledTimes(3);
  execute.mockResolvedValueOnce([]).mockResolvedValueOnce([]).mockResolvedValueOnce([]);
  expect(await stageFactVersion({ ...proposal, packet: credit.packet })).toBe("unchanged");
});
