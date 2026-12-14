import { expect, it, vi } from "vitest";
import { reviewAccess } from "../reviewAccess";
import { row, profile } from "./fixture";
it("reads current authority in the transaction and never opens a global inbox to a claimant", async () => {
  const execute = vi.fn().mockResolvedValue([{ admin: false, owner: true }]);
  expect(await reviewAccess({ execute }, profile, row.artistId)).toBe("claimant");
  expect(await reviewAccess({ execute }, profile)).toBeNull();
  execute.mockResolvedValue([{ admin: true, owner: false }]);
  expect(await reviewAccess({ execute }, profile)).toBe("admin");
  for (const value of [[], [{ admin: false, owner: false }], [{ admin: "true", owner: false }]]) {
    execute.mockResolvedValue(value);
    expect(await reviewAccess({ execute }, profile, row.artistId)).toBeNull();
  }
});
