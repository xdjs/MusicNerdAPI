import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({ request: vi.fn(), pace: vi.fn(async () => true) }));
vi.mock("@/lib/musicbrainz/requestMusicBrainz", () => ({ requestMusicBrainz: m.request }));
vi.mock("@/lib/musicbrainz/sinceLastCall", () => ({ sinceLastCall: m.pace }));
const { fetchUrlOwners } = await import("@/lib/musicbrainz/fetchUrlOwners");

const id = "a74b1b7f-71a5-4011-9441-d0b5e4122711";
const deadline = Date.now() + 60_000;

beforeEach(() => {
  vi.clearAllMocks();
  m.pace.mockResolvedValue(true);
});

describe("fetchUrlOwners", () => {
  it("returns the artists the URL belongs to", async () => {
    m.request.mockResolvedValue({
      status: "ok",
      data: { relations: [{ "target-type": "artist", artist: { id } }] },
    });
    expect(await fetchUrlOwners("https://www.deezer.com/artist/399", deadline)).toEqual(
      new Set([id]),
    );
    expect(m.request.mock.calls[0][0]).toContain("inc=artist-rels");
  });

  it("returns null when the budget is spent or MusicBrainz fails", async () => {
    m.pace.mockResolvedValueOnce(false);
    expect(await fetchUrlOwners("https://x", deadline)).toBeNull();
    expect(m.request).not.toHaveBeenCalled();
    m.request.mockResolvedValue({ status: "not-found" });
    expect(await fetchUrlOwners("https://x", deadline)).toBeNull();
  });
});
