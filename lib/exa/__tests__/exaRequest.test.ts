import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { exaRequest } from "@/lib/exa/exaRequest";

const fetchMock = vi.fn();
beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("EXA_API_KEY", "k");
  fetchMock.mockReset();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("exaRequest", () => {
  it("posts with the key and returns pages", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ results: [{ url: "https://a.com", text: "t" }] })),
    );
    expect(await exaRequest("search", { query: "q" })).toHaveLength(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.exa.ai/search");
    expect(init.headers["x-api-key"]).toBe("k");
  });

  it("throws on an HTTP error, so the job retries", async () => {
    fetchMock.mockResolvedValue(new Response("no", { status: 429 }));
    await expect(exaRequest("contents", {})).rejects.toThrow("HTTP 429");
  });

  it("throws without a key", async () => {
    vi.stubEnv("EXA_API_KEY", "");
    await expect(exaRequest("search", {})).rejects.toThrow("EXA_API_KEY");
  });
});

it("records only the reported search total and does not confuse missing cost with zero", async () => {
  const track = vi.spyOn(await import("@/lib/analytics/trackStoryResearch"), "trackStoryResearch");
  for (const total of [0.007, undefined]) {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ results: [], costDollars: { total } })),
    );
    await exaRequest("search", { query: "artist" });
    expect(track).toHaveBeenLastCalledWith({ phase: "search", cost: total, result: "ok" });
  }
  track.mockRestore();
});
