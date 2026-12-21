import { describe, it, expect, vi, beforeEach } from "vitest";
import { callTool, testServer } from "@/lib/mcp/__tests__/toolTestUtils";

const m = vi.hoisted(() => ({ artist: vi.fn(), queue: vi.fn(), limit: vi.fn() }));
vi.mock("@/lib/stories/storyResearchLimitReached", () => ({
  storyResearchLimitReached: m.limit,
}));
vi.mock("@/lib/artists/getArtistById", () => ({ getArtistById: m.artist }));
vi.mock("@/lib/stories/queueStoriesGenerate", () => ({ queueStoriesGenerate: m.queue }));
const { registerGenerateStoriesTool } = await import("@/lib/mcp/registerGenerateStoriesTool");

const artistId = "aab92f80-f9e1-4299-aa33-7dd85c8de5d3";
const NONE = { track: null, album: null };
const register = (s: ReturnType<typeof testServer>) => registerGenerateStoriesTool(s, "u1");

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  m.artist.mockResolvedValue({ id: artistId });
  m.queue.mockResolvedValue({ jobId: "j1", alreadyRunning: false });
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
});

describe("generate_stories", () => {
  it("registers by name", () => {
    const server = testServer();
    register(server);
    expect(Object.keys((server as any)._registeredTools)).toEqual(["generate_stories"]);
  });

  it("queues the job for anyone signed in and logs who asked", async () => {
    const { result, parsed } = await callTool(register(testServer()), { artistId });
    expect(result.isError).toBeFalsy();
    expect(parsed).toEqual({ jobId: "j1", alreadyRunning: false });
    expect(m.queue).toHaveBeenCalledWith(artistId, NONE);
    expect(console.info).toHaveBeenCalledWith("[MCP] generate_stories", {
      artistId,
      userId: "u1",
      jobId: "j1",
      alreadyRunning: false,
    });
  });

  it("queues stories about a track and its album", async () => {
    await callTool(register(testServer()), {
      artistId,
      track: " Bilongo ",
      album: "Puerta del Sur",
    });
    expect(m.queue).toHaveBeenCalledWith(artistId, { track: "Bilongo", album: "Puerta del Sur" });
  });

  it("reports an unknown artist", async () => {
    m.artist.mockResolvedValueOnce(undefined);
    const { parsed } = await callTool(register(testServer()), { artistId });
    expect(parsed.code).toBe("NOT_FOUND");
  });

  it("queues nothing once the day's research allowance is used", async () => {
    m.limit.mockResolvedValue(true);
    const { parsed } = await callTool(register(testServer()), { artistId });
    expect(parsed.code).toBe("RATE_LIMITED");
    expect(m.queue).not.toHaveBeenCalled();
  });

  it("reports a failure to queue", async () => {
    m.queue.mockRejectedValueOnce(new Error("db"));
    const { parsed } = await callTool(register(testServer()), { artistId });
    expect(parsed.code).toBe("INTERNAL_ERROR");
  });
});
