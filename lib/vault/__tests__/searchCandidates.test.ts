import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { searchRun } from "@/lib/vault/__tests__/searchRun";

const { webSearch } = vi.hoisted(() => ({ webSearch: vi.fn() }));
vi.mock("@/lib/search/webSearch", () => ({ webSearch }));
const { searchCandidates } = await import("@/lib/vault/searchCandidates");

beforeEach(() => {
  vi.stubEnv("EXA_API_KEY", "");
  webSearch.mockReset().mockResolvedValue([]);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("searchCandidates", () => {
  it("replaces one Tavily call with Exa and preserves editorial hits beyond slot five", async () => {
    vi.stubEnv("EXA_API_KEY", "test-key");
    const fetchHits = vi.fn().mockResolvedValue(
      Response.json({
        results: Array.from({ length: 8 }, (_, i) => ({
          url: `https://example.org/interview-${i}`,
          title: `Interview ${i}`,
        })),
      }),
    );
    vi.stubGlobal("fetch", fetchHits);
    const results = await searchCandidates(searchRun(), null);
    expect(fetchHits).toHaveBeenCalledTimes(1);
    expect(webSearch).toHaveBeenCalledTimes(4);
    expect(results.at(-1)?.url).toBe("https://example.org/interview-7");
  });

  it("keeps five broad queries when a YouTube account is already saved", async () => {
    const artist = { name: "Grimes", youtube: "grimes" };
    await searchCandidates(searchRun({ artist, requireComplete: true }), null);
    expect(webSearch).toHaveBeenCalledTimes(5);
    expect(webSearch).toHaveBeenCalledWith("Grimes", { maxResults: 5, throwOnError: true });
    await searchCandidates(searchRun({ artist }), null);
    expect(webSearch).toHaveBeenLastCalledWith('"Grimes" musician interview magazine podcast', {
      maxResults: 5,
    });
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
