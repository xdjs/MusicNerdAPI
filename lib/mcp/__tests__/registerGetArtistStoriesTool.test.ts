import { describe, it, expect, vi, beforeEach } from "vitest";
import { callTool, testServer } from "@/lib/mcp/__tests__/toolTestUtils";

const m = vi.hoisted(() => ({ artist: vi.fn(), read: vi.fn() }));
vi.mock("@/lib/artists/getArtistById", () => ({ getArtistById: m.artist }));
vi.mock("@/lib/stories/readArtistStories", () => ({ readArtistStories: m.read }));
const { registerGetArtistStoriesTool } = await import("@/lib/mcp/registerGetArtistStoriesTool");

const artistId = "aab92f80-f9e1-4299-aa33-7dd85c8de5d3";
const NONE = { track: null, album: null };
const view = { generatedAt: "2026-12-08T15:04:05.000Z", regenerating: false, stories: [] };

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  m.artist.mockResolvedValue({ id: artistId });
  m.read.mockResolvedValue(view);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("get_artist_stories", () => {
  it("registers by name", () => {
    const server = testServer();
    registerGetArtistStoriesTool(server);
    expect(Object.keys((server as any)._registeredTools)).toEqual(["get_artist_stories"]);
  });

  it("returns the same view as GET /api/artist/{id}/stories", async () => {
    const { result, parsed } = await callTool(registerGetArtistStoriesTool(testServer()), {
      artistId,
    });
    expect(result.isError).toBeFalsy();
    expect(parsed).toEqual({ artistId, ...view });
    expect(m.read).toHaveBeenCalledWith(artistId, NONE);
  });

  it("reads a track's stories", async () => {
    await callTool(registerGetArtistStoriesTool(testServer()), { artistId, track: "Bilongo" });
    expect(m.read).toHaveBeenCalledWith(artistId, { track: "Bilongo", album: null });
  });

  it("reports an unknown artist", async () => {
    m.artist.mockResolvedValueOnce(undefined);
    const { parsed } = await callTool(registerGetArtistStoriesTool(testServer()), { artistId });
    expect(parsed.code).toBe("NOT_FOUND");
    expect(m.read).not.toHaveBeenCalled();
  });

  it("reports a failed read", async () => {
    m.read.mockRejectedValueOnce(new Error("db"));
    const { parsed } = await callTool(registerGetArtistStoriesTool(testServer()), { artistId });
    expect(parsed.code).toBe("INTERNAL_ERROR");
  });
});
