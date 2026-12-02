import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({ request: vi.fn(), pace: vi.fn(async () => true) }));
vi.mock("@/lib/musicbrainz/requestMusicBrainz", () => ({ requestMusicBrainz: m.request }));
vi.mock("@/lib/musicbrainz/sinceLastCall", () => ({ sinceLastCall: m.pace }));
const { fetchArtistRelationUrls } = await import("@/lib/musicbrainz/fetchArtistRelationUrls");

const id = "a74b1b7f-71a5-4011-9441-d0b5e4122711";
const deadline = Date.now() + 60_000;
const detail = (relations: unknown[], artistId = id) => ({
  status: "ok",
  data: { id: artistId, relations },
});
const urlRel = (resource: unknown) => ({ "target-type": "url", url: { resource } });

beforeEach(() => {
  vi.clearAllMocks();
  m.pace.mockResolvedValue(true);
});

describe("fetchArtistRelationUrls", () => {
  it("returns the artist's URLs", async () => {
    m.request.mockResolvedValue(
      detail([urlRel("https://a.example/x"), urlRel("https://b.example/y")]),
    );
    expect(await fetchArtistRelationUrls(id, deadline)).toEqual([
      "https://a.example/x",
      "https://b.example/y",
    ]);
  });

  it("returns null for another artist, a non-URL relation or a malformed URL", async () => {
    m.request.mockResolvedValueOnce(detail([], "someone-else"));
    expect(await fetchArtistRelationUrls(id, deadline)).toBeNull();
    m.request.mockResolvedValueOnce(detail([{ "target-type": "artist", artist: { id } }]));
    expect(await fetchArtistRelationUrls(id, deadline)).toBeNull();
    m.request.mockResolvedValueOnce(detail([urlRel("not a url")]));
    expect(await fetchArtistRelationUrls(id, deadline)).toBeNull();
  });

  it("returns null when the budget is spent", async () => {
    m.pace.mockResolvedValueOnce(false);
    expect(await fetchArtistRelationUrls(id, deadline)).toBeNull();
    expect(m.request).not.toHaveBeenCalled();
  });
});
