import { describe, it, expect, vi, beforeEach } from "vitest";
import { searchRun } from "@/lib/vault/__tests__/searchRun";

const { webSearch } = vi.hoisted(() => ({ webSearch: vi.fn() }));
vi.mock("@/lib/search/webSearch", () => ({ webSearch }));
const { searchCandidates } = await import("@/lib/vault/searchCandidates");

beforeEach(() => {
  webSearch.mockReset().mockResolvedValue([]);
});

describe("searchCandidates", () => {
  it("keeps five broad queries when a YouTube account is already saved", async () => {
    const artist = { name: "Grimes", youtube: "grimes" };
    await searchCandidates(searchRun({ artist, requireComplete: true }), null);
    expect(webSearch).toHaveBeenCalledTimes(5);
    expect(webSearch).toHaveBeenCalledWith("Grimes", { maxResults: 5, throwOnError: true });
    await searchCandidates(searchRun({ artist }), null);
    expect(webSearch).toHaveBeenLastCalledWith('"Grimes" discogs credits', { maxResults: 5 });
  });

  it("leaves missing-channel queries to the phase after broad source verification", async () => {
    await searchCandidates(searchRun({ artist: { name: "Grimes" }, requireComplete: true }), null);
    expect(webSearch).toHaveBeenCalledTimes(5);
    expect(webSearch.mock.calls.some(([query]) => query.includes("YouTube"))).toBe(false);
  });

  it("dedupes across queries by normalized URL, drops untitled hits and types each by its URL", async () => {
    webSearch.mockResolvedValue([
      { url: "https://example.com/a", title: "A", snippet: "s" },
      { url: "https://www.example.com/a/", title: "A again", snippet: "s" },
      { url: "https://example.com/b", title: "", snippet: "s" },
    ]);
    const results = await searchCandidates(searchRun(), null);
    expect(results.map(r => r.url)).toEqual(["https://example.com/a"]);
    expect(results[0]).toHaveProperty("type");
  });

  it("retains distinct interviews across queries while collapsing tracking variants", async () => {
    webSearch.mockResolvedValue([
      { url: "https://www.youtube.com/watch?v=sCN628VWkEI", title: "Interview one" },
      { url: "https://www.youtube.com/watch?v=0mGUk6WEUu4", title: "Interview two" },
      { url: "https://www.youtube.com/watch?v=sCN628VWkEI&t=10", title: "One again" },
    ]);
    const results = await searchCandidates(searchRun(), null);
    expect(results.map(r => r.title)).toEqual(["Interview one", "Interview two"]);
  });

  it("seeds the MusicBrainz homepage first, so it survives the dedupe", async () => {
    webSearch.mockResolvedValue([
      { url: "https://grimes.com", title: "Search copy", snippet: "x" },
    ]);
    const results = await searchCandidates(searchRun(), "https://grimes.com");
    expect(results).toEqual([
      { url: "https://grimes.com", title: "Grimes", snippet: "", type: expect.any(String) },
    ]);
  });

  it("gives tagged Lore and identity hits an early slot without growing the query budget", async () => {
    webSearch.mockImplementation(async (query: string) => {
      if (query.includes("official website"))
        return Array.from({ length: 5 }, (_, i) => ({
          url: `https://example.com/link-${i}`,
          title: "Link",
        }));
      if (query === '"Cherele" "Radical" interview feature')
        return [{ url: "https://example.com/original-interview", title: "Original interview" }];
      return [];
    });
    const found = await searchCandidates(
      searchRun({
        artistName: "Cherele",
        artist: { name: "Cherele" },
      }),
      null,
      ["Radical"],
    );
    expect(found.slice(0, 2).map(hit => hit.url)).toEqual([
      "https://example.com/link-0",
      "https://example.com/original-interview",
    ]);
    expect(webSearch).toHaveBeenCalledTimes(5);
  });

  it("propagates a provider failure", async () => {
    webSearch.mockRejectedValue(new Error("provider unavailable"));
    await expect(searchCandidates(searchRun({ requireComplete: true }), null)).rejects.toThrow(
      "provider unavailable",
    );
  });
});
