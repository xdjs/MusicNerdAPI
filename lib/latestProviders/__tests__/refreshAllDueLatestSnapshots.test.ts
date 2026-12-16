import { expect, it, vi } from "vitest";
import { refreshAllDueLatestSnapshots } from "../refreshAllDueLatestSnapshots";

const refresh = vi.hoisted(() => vi.fn());
vi.mock("../refreshDueLatestSnapshots", () => ({ refreshDueLatestSnapshots: refresh }));

it("checks every provider, and one that breaks doesn't stop the others", async () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
  refresh.mockRejectedValueOnce(new Error("db down")).mockResolvedValue(0);
  await expect(refreshAllDueLatestSnapshots(5)).resolves.toBeUndefined();
  expect(refresh.mock.calls).toEqual([
    ["spotify", 5],
    ["deezer", 5],
    ["inprocess", 5],
  ]);
  expect(error).toHaveBeenCalledOnce();
});
