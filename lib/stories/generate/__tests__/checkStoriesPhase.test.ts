import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  verifyStoryDrafts: vi.fn(),
  toNewStory: vi.fn(),
  buildSupportStory: vi.fn(),
  saveStories: vi.fn(),
  storyPhotoOf: vi.fn(),
  link: vi.fn(),
  review: vi.fn(),
  history: vi.fn(),
}));
vi.mock("@/lib/stories/generate/reviewArtistBatch", () => ({ reviewArtistBatch: m.review }));
vi.mock("@/lib/stories/generate/artistStoryHistory", () => ({ artistStoryHistory: m.history }));
const songs = vi.hoisted(() => vi.fn().mockResolvedValue([]));
vi.mock("@/lib/stories/generate/songStoriesTold", () => ({ songStoriesTold: songs }));
vi.mock("@/lib/stories/linkStoriesAmong", () => ({ linkStoriesAmong: m.link }));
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

  it("links the artist's stories among the song's other artists after the job finishes", async () => {
    const credits = ["10000000-0000-4000-8000-000000000002"];
    m.verifyStoryDrafts.mockResolvedValue([]);
    m.link.mockResolvedValue(1);
    // Also when nothing new passed: a first story saved earlier may name them.
    const out = await checkStoriesPhase(job, artist, { ...state, credits });
    expect(m.link).toHaveBeenCalledWith(["a1", ...credits]);
    expect(m.saveStories.mock.invocationCallOrder[0]).toBeLessThan(
      m.link.mock.invocationCallOrder[0],
    );
    expect(out.done).toBe(true);
    // A failed link never fails a finished job, and no credits means no link.
    m.link.mockReset().mockRejectedValue(new Error("db"));
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect((await checkStoriesPhase(job, artist, { ...state, credits })).done).toBe(true);
    m.link.mockClear();
    await checkStoriesPhase(job, artist, state);
    expect(m.link).not.toHaveBeenCalled();
  });

  it("keeps every distinct story from a song job, four at most, under the song", async () => {
    const target = { track: "Remind Me to Forget", album: null };
    const page = (n: number) => ({
      url: "https://example.org/" + n,
      origin: { start: n * 100, end: n * 100 + 50, digest: String(n).repeat(64) },
    });
    m.verifyStoryDrafts.mockResolvedValue(
      [1, 2, 3, 4, 5].map(n => ({ draft: { kind: "track", headline: "H" + n }, page: page(n) })),
    );
    m.history.mockResolvedValue([]);
    m.review.mockImplementation(async (_name: string, items: unknown[]) => items);
    m.buildSupportStory.mockResolvedValue(null);
    m.saveStories.mockResolvedValue(4);
    await checkStoriesPhase(job, artist, {
      ...state,
      research: { ...state.research, target, passageCount: 5 },
    });
    const [, , saved, savedTarget] = m.saveStories.mock.calls[0];
    expect(saved).toHaveLength(4);
    expect(saved.every((story: { independent?: boolean }) => story.independent)).toBe(true);
    expect(savedTarget).toEqual(target);
    expect(m.review).toHaveBeenCalledTimes(1);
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
