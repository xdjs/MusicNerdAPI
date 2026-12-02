import { describe, it, expect, vi } from "vitest";

const queue = vi.hoisted(() => vi.fn());
vi.mock("@/lib/units/queueUnitSync", () => ({ queueUnitSync: queue }));
const { queueSourceUnitSync } = await import("@/lib/vaultSources/queueSourceUnitSync");

describe("queueSourceUnitSync", () => {
  it("queues a unit sync for the artist", async () => {
    queue.mockResolvedValueOnce(true);
    await queueSourceUnitSync("a1");
    expect(queue).toHaveBeenCalledWith("a1");
  });

  it("logs the artist only when queueing fails, and never throws", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    queue.mockRejectedValueOnce(new Error("insert ... secret params"));
    await expect(queueSourceUnitSync("a1")).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith("[vault] Could not queue a unit sync for artist a1");
    warn.mockRestore();
  });
});
