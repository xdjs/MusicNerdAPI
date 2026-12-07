import { describe, it, expect, vi, beforeEach } from "vitest";
import { callTool, testServer } from "@/lib/mcp/__tests__/toolTestUtils";

const m = vi.hoisted(() => ({ canEdit: vi.fn(), artist: vi.fn(), queue: vi.fn() }));
vi.mock("@/lib/auth/canEditArtist", () => ({ canEditArtist: m.canEdit }));
vi.mock("@/lib/artists/getArtistById", () => ({ getArtistById: m.artist }));
vi.mock("@/lib/stories/queueStoriesGenerate", () => ({ queueStoriesGenerate: m.queue }));
const { registerRegenerateStoriesTool } = await import("@/lib/mcp/registerRegenerateStoriesTool");

const artistId = "aab92f80-f9e1-4299-aa33-7dd85c8de5d3";
const register = (s: ReturnType<typeof testServer>) => registerRegenerateStoriesTool(s, "u1");

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  m.canEdit.mockResolvedValue(true);
  m.artist.mockResolvedValue({ id: artistId });
  m.queue.mockResolvedValue({ jobId: "j1", alreadyRunning: false });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("regenerate_stories", () => {
  it("registers by name", () => {
    const server = testServer();
    register(server);
    expect(Object.keys((server as any)._registeredTools)).toEqual(["regenerate_stories"]);
  });

  it("queues the job for the claimant or an admin", async () => {
    const { result, parsed } = await callTool(register(testServer()), { artistId });
    expect(result.isError).toBeFalsy();
    expect(parsed).toEqual({ jobId: "j1", alreadyRunning: false });
    expect(m.canEdit).toHaveBeenCalledWith("u1", artistId);
    expect(m.queue).toHaveBeenCalledWith(artistId);
  });

  it("refuses anyone else", async () => {
    m.canEdit.mockResolvedValueOnce(false);
    const { result, parsed } = await callTool(register(testServer()), { artistId });
    expect(result.isError).toBe(true);
    expect(parsed.code).toBe("FORBIDDEN");
    expect(m.queue).not.toHaveBeenCalled();
  });

  it("reports an unknown artist", async () => {
    m.artist.mockResolvedValueOnce(undefined);
    const { parsed } = await callTool(register(testServer()), { artistId });
    expect(parsed.code).toBe("NOT_FOUND");
  });

  it("reports a failure to queue", async () => {
    m.queue.mockRejectedValueOnce(new Error("db"));
    const { parsed } = await callTool(register(testServer()), { artistId });
    expect(parsed.code).toBe("INTERNAL_ERROR");
  });
});
