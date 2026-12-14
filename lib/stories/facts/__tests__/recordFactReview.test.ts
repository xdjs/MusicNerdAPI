import { expect, it, vi, beforeEach } from "vitest";
import { recordFactReview } from "../recordFactReview";
import { row, profile, versionId, credit } from "./fixture";
const { execute, access, lock } = vi.hoisted(() => ({
  execute: vi.fn(),
  access: vi.fn(),
  lock: vi.fn(),
}));
vi.mock("@/lib/db/db", () => ({
  db: { transaction: async (fn: (tx: { execute: typeof execute }) => unknown) => fn({ execute }) },
}));
vi.mock("../reviewAccess", () => ({ reviewAccess: access }));
vi.mock("@/lib/db/lockArtistRow", () => ({ lockArtistRow: lock }));
const req = {
  artistId: row.artistId,
  versionId,
  eventCount: 0,
  action: "dispute" as const,
  note: "This was a remix.",
};
beforeEach(() => {
  execute.mockReset();
  access.mockReset();
  lock.mockClear();
});
function responses(r: unknown) {
  execute
    .mockResolvedValueOnce([{ id: row.id }])
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([r])
    .mockResolvedValueOnce([{ eventCount: 1 }]);
}
it("locks first and restricts approval and withdrawal to the current admin", async () => {
  for (const action of ["approve", "withdraw"] as const) {
    access.mockResolvedValue("claimant");
    expect(await recordFactReview(profile, { ...req, action })).toBe(403);
    expect(lock).toHaveBeenCalledWith(expect.anything(), row.artistId);
    expect(execute).not.toHaveBeenCalled();
  }
});
it("appends once for a scoped, current version", async () => {
  access.mockResolvedValue("claimant");
  responses(credit);
  expect(await recordFactReview(profile, req)).toEqual({ id: row.id, versionId, eventCount: 1 });
});
it("never clears an already disputed version or acts on stale data", async () => {
  access.mockResolvedValue("admin");
  for (const changes of [
    { eventCount: 2 },
    { versionId: profile },
    { decision: "dispute", decisionVersion: versionId, eventCount: 1 },
    { scopeActive: false },
  ]) {
    execute.mockReset();
    responses({ ...credit, ...changes });
    expect(
      await recordFactReview(profile, {
        ...req,
        eventCount: changes.decision ? 1 : 0,
        action: "approve",
      }),
    ).toBe(409);
    expect(execute).toHaveBeenCalledTimes(3);
  }
});
