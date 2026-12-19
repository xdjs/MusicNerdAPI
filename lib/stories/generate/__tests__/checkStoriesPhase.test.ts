import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  verifyStoryDrafts: vi.fn(),
  toNewStory: vi.fn(),
  buildSupportStory: vi.fn(),
  saveStories: vi.fn(),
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
vi.mock("@/lib/stories/generate/saveStories", () => ({ saveStories: m.saveStories }));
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
  it("adds the checked stories, artist first, then the support story", async () => {
    m.verifyStoryDrafts.mockResolvedValue([checked("discovery", "d"), checked("artist", "a")]);
    m.buildSupportStory.mockResolvedValue({ kind: "support" });
    m.saveStories.mockResolvedValue(2);
    const out = await checkStoriesPhase(job, artist, state);
    expect(out).toEqual({
      done: true,
      progress: "Added 2 new stories of 3 (2 checked, 0 without a photo)",
    });
    expect(m.saveStories.mock.calls[0][2].map((s: { kind: string }) => s.kind)).toEqual([
      "artist",
      "discovery",
      "support",
    ]);
  });

  it("keeps the existing stories when nothing passes", async () => {
    m.verifyStoryDrafts.mockResolvedValue([]);
    expect((await checkStoriesPhase(job, artist, state)).done).toBe(true);
    expect(m.saveStories).toHaveBeenCalledWith(
      "a1",
      "j1",
      null,
      { track: null, album: null },
      expect.anything(),
    );
    expect(m.buildSupportStory).not.toHaveBeenCalled();
  });

  it("drops a story with no photo, and keeps the existing stories when none has one", async () => {
    m.verifyStoryDrafts.mockResolvedValue([checked("artist", "a"), checked("discovery", "d")]);
    m.toNewStory.mockImplementation(async d => (d.kind === "artist" ? { kind: "artist" } : null));
    m.buildSupportStory.mockResolvedValue(null);
    m.saveStories.mockResolvedValue(1);
    expect((await checkStoriesPhase(job, artist, state)).progress).toBe(
      "Added 1 new stories of 1 (2 checked, 1 without a photo)",
    );
    await expect(m.toNewStory.mock.calls[0][3]).resolves.toBe("stored:artist.jpg");
    m.toNewStory.mockResolvedValue(null);
    const out = await checkStoriesPhase(job, artist, state);
    expect(out.progress).toBe("No checked story had a photo; kept the existing stories");
    expect(m.saveStories).toHaveBeenLastCalledWith(
      "a1",
      "j1",
      null,
      { track: null, album: null },
      expect.anything(),
    );
  });

  it("adds the stories to the track's when the research was about a track", async () => {
    const target = { track: "Bilongo", album: null };
    m.verifyStoryDrafts.mockResolvedValue([checked("artist", "https://a.com")]);
    m.buildSupportStory.mockResolvedValue(null);
    m.saveStories.mockResolvedValue(1);
    await checkStoriesPhase(job, artist, { ...state, research: { ...state.research, target } });
    expect(m.saveStories.mock.calls[0][3]).toEqual(target);
  });
});

describe("stories saved as they were written", () => {
  const page = (index: number) => ({ index, url: "u" + index, title: "", text: "", image: null });
  const draft = (citIndex: number, kind: "artist" | "discovery", told?: true) => ({
    kind,
    citIndex,
    headline: "H" + citIndex,
    text: "T" + citIndex,
    recommendedArtist: null,
    ...(told ? { told } : {}),
  });
  const early = {
    ...state,
    research: { ...state.research, citations: [1, 2, 3, 4].map(page) },
    drafts: [
      draft(1, "discovery", true),
      draft(2, "discovery", true),
      draft(3, "discovery"),
      draft(4, "artist"),
    ],
    storyEvidence: { s1: "k1", s2: "k2" },
  };

  it("checks only the open drafts and counts the saved ones towards the limits", async () => {
    m.verifyStoryDrafts.mockImplementation(async drafts =>
      drafts.map((d: { citIndex: number }) => ({ draft: d, page: page(d.citIndex) })),
    );
    m.buildSupportStory.mockResolvedValue({ kind: "support" });
    m.saveStories.mockResolvedValue(2);
    const out = await checkStoriesPhase(job, artist, early);
    expect(
      m.verifyStoryDrafts.mock.calls[0][0].map((d: { citIndex: number }) => d.citIndex),
    ).toEqual([3, 4]);
    expect(m.saveStories.mock.calls[0][2].map((s: { kind: string }) => s.kind)).toEqual([
      "artist",
      "support",
    ]);
    expect(m.saveStories.mock.calls[0][5]).toBe(2);
    expect(out.progress).toMatch(/2 saved earlier/);
  });

  it("still adds the support story and finishes when nothing else passes", async () => {
    m.verifyStoryDrafts.mockResolvedValue([]);
    m.buildSupportStory.mockResolvedValue({ kind: "support" });
    m.saveStories.mockResolvedValue(1);
    expect((await checkStoriesPhase(job, artist, early)).done).toBe(true);
    expect(m.saveStories.mock.calls[0][2]).toEqual([{ kind: "support" }]);
  });
});
