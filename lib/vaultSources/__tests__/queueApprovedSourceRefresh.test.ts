import { describe, it, expect, vi, beforeEach } from "vitest";
import type { VaultSource } from "@/lib/vault/types";

const queue = vi.hoisted(() => vi.fn());
vi.mock("@/lib/research/queueLoreRefresh", () => ({ queueLoreRefresh: queue }));
const { queueApprovedSourceRefresh } =
  await import("@/lib/vaultSources/queueApprovedSourceRefresh");

const source = (status: string) => ({ id: "s1", artistId: "a1", status }) as VaultSource;

beforeEach(() => {
  vi.clearAllMocks();
  queue.mockResolvedValue(true);
});

describe("queueApprovedSourceRefresh", () => {
  it("queues a Lore refresh for an approved source", async () => {
    expect(await queueApprovedSourceRefresh(source("approved"), "c1", "u1")).toBeUndefined();
    expect(queue).toHaveBeenCalledWith("a1", "c1", { userId: "u1", trigger: "source_submission" });
  });

  it("does nothing for a source waiting for review", async () => {
    expect(await queueApprovedSourceRefresh(source("pending"), "c1", "u1")).toBeUndefined();
    expect(queue).not.toHaveBeenCalled();
  });

  it("warns instead of failing when the refresh can't start", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    queue.mockRejectedValueOnce(new Error("pool"));
    expect(await queueApprovedSourceRefresh(source("approved"), "c1", "u1")).toMatch(/Look again/);
    error.mockRestore();
  });
});
