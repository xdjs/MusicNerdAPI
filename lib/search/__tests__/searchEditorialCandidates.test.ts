import { afterEach, expect, it, vi } from "vitest";
import { searchEditorialCandidates } from "../searchEditorialCandidates";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("uses one bounded Exa query and only returns candidate article URLs", async () => {
  vi.stubEnv("EXA_API_KEY", "test-key");
  const search = vi.fn().mockResolvedValue(
    Response.json({
      results: [
        { url: "https://example.org/interview", title: "Interview" },
        { url: "file:///tmp/article", title: "Invalid" },
        { url: "https://example.org/untitled" },
      ],
    }),
  );
  vi.stubGlobal("fetch", search);
  expect(await searchEditorialCandidates('"A Band" musician interview magazine podcast')).toEqual([
    { url: "https://example.org/interview", title: "Interview", snippet: "" },
  ]);
  expect(search).toHaveBeenCalledTimes(1);
  expect(JSON.parse(search.mock.calls[0][1].body)).toEqual({
    query: '"A Band" musician interview magazine podcast',
    type: "auto",
    numResults: 8,
  });
});

it("falls back to the caller when Exa is unavailable", async () => {
  const search = vi.fn().mockResolvedValue(new Response(null, { status: 429 }));
  vi.stubGlobal("fetch", search);
  vi.stubEnv("EXA_API_KEY", "");
  expect(await searchEditorialCandidates("interview")).toBeNull();
  expect(search).not.toHaveBeenCalled();
  vi.stubEnv("EXA_API_KEY", "test-key");
  expect(await searchEditorialCandidates("interview")).toBeNull();
});
