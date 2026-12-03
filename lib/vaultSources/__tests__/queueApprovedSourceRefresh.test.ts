import { describe, it, expect, vi, beforeEach } from "vitest";
import type { VaultSource } from "@/lib/vault/types";

const { queue, sync } = vi.hoisted(() => ({ queue: vi.fn(), sync: vi.fn() }));
vi.mock("@/lib/research/queueLoreRefresh", () => ({ queueLoreRefresh: queue }));
vi.mock("@/lib/vaultSources/queueSourceUnitSync", () => ({ queueSourceUnitSync: sync }));
const { queueApprovedSourceRefresh } =
  await import("@/lib/vaultSources/queueApprovedSourceRefresh");

const source = (status: string) => ({ id: "s1", artistId: "a1", status }) as VaultSource;

beforeEach(() => {
  vi.clearAllMocks();
  queue.mockResolvedValue(true);
});

describe("queueApprovedSourceRefresh", () => {
  it("indexes an approved source and queues a Lore refresh", async () => {
    expect(await queueApprovedSourceRefresh(source("approved"), "c1", "u1")).toBeUndefined();
    expect(queue).toHaveBeenCalledWith("a1", "c1", { userId: "u1", trigger: "source_submission" });
    expect(sync).toHaveBeenCalledWith("a1");
  });

  it("does nothing for a source waiting for review", async () => {
    expect(await queueApprovedSourceRefresh(source("pending"), "c1", "u1")).toBeUndefined();
    expect(queue).not.toHaveBeenCalled();
    expect(sync).not.toHaveBeenCalled();
  });

  it("warns instead of failing when the refresh can't start", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    queue.mockRejectedValueOnce(new Error("pool"));
    expect(await queueApprovedSourceRefresh(source("approved"), "c1", "u1")).toMatch(/Look again/);
    error.mockRestore();
  });
});
