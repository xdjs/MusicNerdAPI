import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  verifyStoryDrafts: vi.fn(),
  toNewStory: vi.fn(),
  buildSupportStory: vi.fn(),
  saveStorySet: vi.fn(),
  storyPhotoOf: vi.fn(),
}));
vi.mock("@/lib/stories/generate/storyPhotoOf", () => ({ storyPhotoOf: m.storyPhotoOf }));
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
  m.storyPhotoOf.mockResolvedValue("stored:artist.jpg");
});

describe("checkStoriesPhase", () => {
  it("saves the checked stories, artist first, then the support story", async () => {
    m.verifyStoryDrafts.mockResolvedValue([checked("discovery", "d"), checked("artist", "a")]);
    m.buildSupportStory.mockResolvedValue({ kind: "support" });
    const out = await checkStoriesPhase(job, artist, state);
    expect(out).toEqual({
      done: true,
      progress: "Saved 3 stories (2 checked, 0 without a photo)",
    });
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

  it("drops a story with no photo, and keeps the current set when none has one", async () => {
    m.verifyStoryDrafts.mockResolvedValue([checked("artist", "a"), checked("discovery", "d")]);
    m.toNewStory.mockImplementation(async d => (d.kind === "artist" ? { kind: "artist" } : null));
    m.buildSupportStory.mockResolvedValue(null);
    expect((await checkStoriesPhase(job, artist, state)).progress).toBe(
      "Saved 1 stories (2 checked, 1 without a photo)",
    );
    expect(m.toNewStory.mock.calls[0][3]).toBe("stored:artist.jpg");
    m.toNewStory.mockResolvedValue(null);
    const out = await checkStoriesPhase(job, artist, state);
    expect(out.progress).toBe("No checked story had a photo; kept the current set");
    expect(m.saveStorySet).toHaveBeenLastCalledWith("a1", "j1", null);
  });
});
