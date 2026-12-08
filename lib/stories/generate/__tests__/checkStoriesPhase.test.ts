import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  verifyStoryDrafts: vi.fn(),
  toNewStory: vi.fn(),
  buildSupportStory: vi.fn(),
  saveStorySet: vi.fn(),
}));
vi.mock("@/lib/stories/generate/verifyStoryDrafts", () => ({
  verifyStoryDrafts: m.verifyStoryDrafts,
}));
vi.mock("@/lib/stories/generate/toNewStory", () => ({ toNewStory: m.toNewStory }));
vi.mock("@/lib/stories/generate/buildSupportStory", () => ({
  buildSupportStory: m.buildSupportStory,
}));
vi.mock("@/lib/stories/generate/saveStorySet", () => ({ saveStorySet: m.saveStorySet }));
const { checkStoriesPhase } = await import("@/lib/stories/generate/checkStoriesPhase");

const artist = { id: "a1", name: "Bio Ritmo" } as never;
const job = { id: "j1" } as never;
const checked = (kind: string, url: string) => ({ draft: { kind }, page: { url } });
const state = {
  phase: "check" as const,
  research: { artistName: "Bio Ritmo", lore: "", citations: [] },
  drafts: [],
};

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  m.toNewStory.mockImplementation(async d => ({ kind: d.kind }));
});

describe("checkStoriesPhase", () => {
  it("saves the checked stories, artist first, then the support story", async () => {
    m.verifyStoryDrafts.mockResolvedValue([checked("discovery", "d"), checked("artist", "a")]);
    m.buildSupportStory.mockResolvedValue({ kind: "support" });
    const out = await checkStoriesPhase(job, artist, state);
    expect(out).toEqual({ done: true, progress: "Saved 3 stories" });
    expect(m.saveStorySet.mock.calls[0][2].map((s: { kind: string }) => s.kind)).toEqual([
      "artist",
      "discovery",
      "support",
    ]);
  });

  it("keeps the current set when nothing passes", async () => {
    m.verifyStoryDrafts.mockResolvedValue([]);
    expect((await checkStoriesPhase(job, artist, state)).done).toBe(true);
    expect(m.saveStorySet).toHaveBeenCalledWith("a1", "j1", null);
    expect(m.buildSupportStory).not.toHaveBeenCalled();
  });
});
