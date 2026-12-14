import { expect, it, vi } from "vitest";
import { readFactReviews } from "../readFactReviews";
import { credit, profile } from "./fixture";
const { execute } = vi.hoisted(() => ({ execute: vi.fn() }));
vi.mock("@/lib/db/db", () => ({
  db: { transaction: async (fn: (tx: { execute: typeof execute }) => unknown) => fn({ execute }) },
}));
it("denies unclaimed scope before reading facts and only projects safe review fields", async () => {
  const filters = { artistId: credit.artistId, view: "all" as const, limit: 10 };
  execute.mockResolvedValueOnce([{ admin: false, owner: false }]);
  expect(await readFactReviews(profile, filters)).toBe(403);
  expect(execute).toHaveBeenCalledTimes(1);
  execute
    .mockResolvedValueOnce([{ admin: false, owner: true }])
    .mockResolvedValueOnce([{ ...credit, lastReport: "internal" }]);
  const results = await readFactReviews(profile, filters);
  expect(results).toMatchObject({ reviews: [{ text: "K." }], nextBefore: null });
  expect(JSON.stringify(results)).not.toMatch(
    /packet|note|entry|internal|activeCredit|lastReport|audit/,
  );
});
it("returns the acting profile as review scope and allows a pending-only filter", async () => {
  const linked = {
    ...credit,
    subjects: [profile],
    packet: { ...credit.packet, gate: { ...credit.packet.gate, lowRisk: false } },
  };
  execute
    .mockResolvedValueOnce([{ admin: false, owner: true }])
    .mockResolvedValueOnce([linked, credit]);
  expect(
    await readFactReviews(profile, { artistId: profile, view: "pending", limit: 10 }),
  ).toMatchObject({
    reviews: [{ artistId: profile, state: "pending", artistName: credit.artistName }],
  });
});
