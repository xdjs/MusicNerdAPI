import { describe, it, expect, vi, beforeEach } from "vitest";

const execute = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({ db: { execute } }));
const { queueStoriesGenerate } = await import("@/lib/stories/queueStoriesGenerate");

beforeEach(() => execute.mockReset());

describe("queueStoriesGenerate", () => {
  it("returns the new job", async () => {
    execute.mockResolvedValueOnce([{ id: "j-new" }]);
    expect(await queueStoriesGenerate("a1")).toEqual({ jobId: "j-new", alreadyRunning: false });
    expect(execute).toHaveBeenCalledOnce();
  });

  it("returns the live job instead of queueing a second", async () => {
    execute.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: "j-live" }]);
    expect(await queueStoriesGenerate("a1")).toEqual({ jobId: "j-live", alreadyRunning: true });
  });

  it("throws when neither a new nor a live job can be found", async () => {
    execute.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    await expect(queueStoriesGenerate("a1")).rejects.toThrow();
  });
});
