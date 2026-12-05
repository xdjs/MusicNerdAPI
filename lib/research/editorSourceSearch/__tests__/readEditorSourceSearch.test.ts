import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({ execute: vi.fn() }));
vi.mock("@/lib/db/db", () => ({ db: { execute: m.execute } }));
const { readEditorSourceSearch } =
  await import("@/lib/research/editorSourceSearch/readEditorSourceSearch");

const row = (status: string, over = {}) => ({
  id: "j1",
  artist_id: "a1",
  status,
  requester_id: "u1",
  count: 2,
  ...over,
});

beforeEach(() => m.execute.mockReset());

describe("readEditorSourceSearch", () => {
  it("returns null when no source search carries the requestId", async () => {
    m.execute.mockResolvedValueOnce([]);
    expect(await readEditorSourceSearch("r1")).toBeNull();
  });

  it.each([
    ["queued", "pending"],
    ["pending", "pending"],
    ["running", "running"],
    ["done", "done"],
    ["failed", "failed"],
  ])("maps job status %s to phase %s with the sources it added", async (status, phase) => {
    m.execute.mockResolvedValueOnce([row(status)]);
    expect(await readEditorSourceSearch("r1")).toEqual({
      jobId: "j1",
      artistId: "a1",
      requesterId: "u1",
      phase,
      count: 2,
    });
  });

  it("reads a string count from the driver as a number", async () => {
    m.execute.mockResolvedValueOnce([row("done", { count: "4" })]);
    expect((await readEditorSourceSearch("r1"))?.count).toBe(4);
  });
});
