import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({ execute: vi.fn(), activity: vi.fn() }));
vi.mock("@/lib/ownership/withScopedArtistWrite", () => ({
  withScopedArtistWrite: async (_a: string, fn: (tx: unknown) => unknown) =>
    fn({ execute: m.execute }),
}));
vi.mock("@/lib/activity/recordArtistActivity", () => ({ recordArtistActivity: m.activity }));
const { queueEditorSourceSearch, EDITOR_SOURCE_SEARCH_COOLDOWN_MS } =
  await import("@/lib/research/editorSourceSearch/queueEditorSourceSearch");

const input = { claimId: "c1", requestId: "r1", userId: "u1" };
const NOW = Date.parse("2026-12-05T12:00:00Z");

beforeEach(() => {
  m.execute.mockReset();
  m.activity.mockReset().mockResolvedValue("ev1");
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

describe("queueEditorSourceSearch", () => {
  it("is busy while a source search is live, without recording activity", async () => {
    m.execute.mockResolvedValueOnce([{ live: true, last_started: null }]);
    expect(await queueEditorSourceSearch("a1", input)).toEqual({ kind: "busy" });
    expect(m.activity).not.toHaveBeenCalled();
  });

  it("is cooling down within 30 minutes of the last search, rounding seconds up", async () => {
    const started = new Date(NOW - EDITOR_SOURCE_SEARCH_COOLDOWN_MS + 90_500).toISOString();
    m.execute.mockResolvedValueOnce([{ live: false, last_started: started }]);
    expect(await queueEditorSourceSearch("a1", input)).toEqual({
      kind: "cooldown",
      retryAfterS: 91,
    });
    expect(m.activity).not.toHaveBeenCalled();
  });

  it("queues a job carrying the claim, requestId and requester, attributed to new activity", async () => {
    const started = new Date(NOW - EDITOR_SOURCE_SEARCH_COOLDOWN_MS - 1).toISOString();
    m.execute
      .mockResolvedValueOnce([{ live: false, last_started: started }])
      .mockResolvedValueOnce([{ id: "j1" }]);
    expect(await queueEditorSourceSearch("a1", input)).toEqual({ kind: "queued", jobId: "j1" });
    expect(m.activity).toHaveBeenCalledWith("a1", "source_search", {}, expect.anything());
    const insert = m.execute.mock.calls[1][0];
    expect(JSON.stringify(insert)).toContain(
      JSON.stringify(JSON.stringify({ claimId: "c1", requestId: "r1", requesterId: "u1" })),
    );
    expect(JSON.stringify(insert)).toContain("ev1");
  });

  it("is busy when the one-live index drops a racing insert", async () => {
    m.execute
      .mockResolvedValueOnce([{ live: false, last_started: null }])
      .mockResolvedValueOnce([]);
    expect(await queueEditorSourceSearch("a1", input)).toEqual({ kind: "busy" });
  });
});
