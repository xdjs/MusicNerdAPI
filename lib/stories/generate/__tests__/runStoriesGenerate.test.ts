import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  getArtistById: vi.fn(),
  saveJobProgress: vi.fn(),
  saveStories: vi.fn(),
  writeStoriesPhase: vi.fn(),
  checkStoriesPhase: vi.fn(),
}));
vi.mock("@/lib/artists/getArtistById", () => ({ getArtistById: m.getArtistById }));
vi.mock("@/lib/research/saveJobProgress", () => ({ saveJobProgress: m.saveJobProgress }));
vi.mock("@/lib/stories/generate/saveStories", () => ({ saveStories: m.saveStories }));
vi.mock("@/lib/stories/generate/writeStoriesPhase", () => ({
  writeStoriesPhase: m.writeStoriesPhase,
}));
vi.mock("@/lib/stories/generate/checkStoriesPhase", () => ({
  checkStoriesPhase: m.checkStoriesPhase,
}));
const { runStoriesGenerate } = await import("@/lib/stories/generate/runStoriesGenerate");

const job = (state = {}) => ({ id: "j1", artistId: "a1", cursor: 0, state }) as never;
const later = () => Date.now() + 55_000;
const saved = {
  phase: "check",
  research: { artistName: "Bio Ritmo", lore: "", citations: [] },
  drafts: [],
};

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  m.getArtistById.mockResolvedValue({ id: "a1", name: "Bio Ritmo" });
  m.writeStoriesPhase.mockResolvedValue({ done: false, progress: "w" });
  m.checkStoriesPhase.mockResolvedValue({ done: true, progress: "c" });
});

describe("runStoriesGenerate", () => {
  it("writes on the first slice and checks on the second", async () => {
    expect(await runStoriesGenerate(job(), later())).toEqual({ done: false, progress: "w" });
    expect(await runStoriesGenerate(job(saved), later())).toEqual({ done: true, progress: "c" });
  });

  it("starts over at writing when the saved state doesn't parse", async () => {
    await runStoriesGenerate(job({ phase: "check", drafts: "bad" }), later());
    expect(m.writeStoriesPhase).toHaveBeenCalled();
    expect(m.checkStoriesPhase).not.toHaveBeenCalled();
  });

  it("hands a short slice back without a model call", async () => {
    const out = await runStoriesGenerate(job(), Date.now() + 5_000);
    expect(out.waiting).toBe(true);
    expect(m.saveJobProgress).toHaveBeenCalledWith("j1", 0);
    expect(m.writeStoriesPhase).not.toHaveBeenCalled();
  });

  it("finishes without stories for an artist with no name", async () => {
    m.getArtistById.mockResolvedValue({ id: "a1", name: " " });
    expect((await runStoriesGenerate(job(), later())).done).toBe(true);
    expect(m.saveStories).toHaveBeenCalledWith(
      "a1",
      "j1",
      null,
      undefined,
      expect.objectContaining({
        report: { emptyReason: "missing_artist_name", omitted: 0, rejections: [] },
      }),
    );
    expect(m.writeStoriesPhase).not.toHaveBeenCalled();
  });
});

it("defers the artist search if the remaining tick cannot also fit selection and writing", async () => {
  const result = await runStoriesGenerate(job(), Date.now() + 41000);
  expect(result.waiting).toBe(true);
  expect(m.writeStoriesPhase).not.toHaveBeenCalled();
  expect((await runStoriesGenerate(job(saved), Date.now() + 41000)).progress).toBe("c");
  expect(
    (await runStoriesGenerate(job({ target: { track: "Song", album: null } }), Date.now() + 41000))
      .progress,
  ).toBe("w");
});

it("allows time for verification, editorial review and photos together", async () => {
  const pending = job({ ...saved, research: { ...saved.research, passageCount: 19 } });
  expect((await runStoriesGenerate(pending, Date.now() + 39000)).waiting).toBe(true);
  expect(m.checkStoriesPhase).not.toHaveBeenCalled();
  expect((await runStoriesGenerate(pending, Date.now() + 51000)).progress).toBe("c");
});
