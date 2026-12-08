import { describe, it, expect, vi } from "vitest";

const queueStoriesGenerate = vi.hoisted(() => vi.fn());
vi.mock("@/lib/stories/queueStoriesGenerate", () => ({ queueStoriesGenerate }));
const { queueClaimStories } = await import("@/lib/claimBuild/queueClaimStories");

describe("queueClaimStories", () => {
  it("queues the artist's stories", async () => {
    queueStoriesGenerate.mockResolvedValue({ jobId: "j1", alreadyRunning: false });
    await queueClaimStories("a1");
    expect(queueStoriesGenerate).toHaveBeenCalledWith("a1");
  });
});
