import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  gather: vi.fn(),
  write: vi.fn(),
  save: vi.fn(),
  first: vi.fn(),
  desk: vi.fn(),
  history: vi.fn(),
}));
vi.mock("@/lib/stories/generate/storyDesk", () => ({ storyDesk: m.desk }));
vi.mock("@/lib/stories/generate/artistStoryHistory", () => ({ artistStoryHistory: m.history }));
vi.mock("@/lib/stories/generate/writeFirstStory", () => ({ writeFirstStory: m.first }));
vi.mock("@/lib/stories/generate/gatherStoryResearch", () => ({ gatherStoryResearch: m.gather }));
vi.mock("@/lib/stories/generate/writeStoryDrafts", () => ({ writeStoryDrafts: m.write }));
vi.mock("@/lib/research/saveJobProgress", () => ({ saveJobProgress: m.save }));
const { writeStoriesPhase } = await import("@/lib/stories/generate/writeStoriesPhase");

const artist = { id: "a1", name: "Bio Ritmo" } as never;
const research = { artistName: "Bio Ritmo", lore: "", citations: [] };

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  m.gather.mockResolvedValue(research);
  m.write.mockResolvedValue([]);
});

describe("writeStoriesPhase", () => {
  it("researches the track the job was queued with, and saves the research for the check", async () => {
    const target = { track: "Bilongo", album: null };
    const job = { id: "j1", state: { target } } as never;
    const out = await writeStoriesPhase(job, artist);
    expect(m.gather).toHaveBeenCalledWith("a1", "Bio Ritmo", target, expect.any(Function));
    expect(m.save).toHaveBeenCalledWith("j1", 1, {
      state: {
        phase: "check",
        research,
        drafts: [],
        storyDiagnostics: { emptyReason: "no_sources", omitted: 0, rejections: [] },
      },
    });
    expect(out.done).toBe(false);
  });

  it("researches the artist for a job with no target", async () => {
    await writeStoriesPhase({ id: "j1", state: {} } as never, artist);
    expect(m.gather).toHaveBeenCalledWith(
      "a1",
      "Bio Ritmo",
      { track: null, album: null },
      expect.any(Function),
    );
  });
});

it("distinguishes an empty writer response from missing sources", async () => {
  m.gather.mockResolvedValue({ ...research, citations: [{ index: 1 }] });
  await writeStoriesPhase({ id: "j1", state: {} } as never, artist);
  expect(m.save.mock.calls[0][2].state.storyDiagnostics).toEqual({
    emptyReason: "no_drafts",
    rejections: [],
    omitted: 0,
  });
});

it("passes the scheduler deadline to the writers after the search", async () => {
  const deadline = Date.now() + 51000;
  await writeStoriesPhase({ id: "j1", state: {} } as never, artist, deadline);
  expect(m.write).toHaveBeenCalledWith(research, deadline, undefined);
  expect(m.desk).not.toHaveBeenCalled();
});

it("saves an artist's stories as they are written and leaves only the rest for the check", async () => {
  const page = (index: number) => ({ index, url: "u" + index, title: "", text: "", image: null });
  const draft = (citIndex: number) => ({
    kind: "artist",
    citIndex,
    headline: "H" + citIndex,
    text: "T" + citIndex,
    recommendedArtist: null,
  });
  const [saved, held, open] = [draft(1), draft(2), draft(3)];
  const found = { ...research, citations: [page(1), page(2), page(3)], passageCount: 9 };
  const offer = vi.fn();
  const close = vi.fn().mockResolvedValue({
    saved: new Map([[saved, { id: "s2", key: "d:1:5" }]]),
    rejected: new Map([[held, [held, "editorial_hold"]]]),
  });
  m.gather.mockResolvedValue(found);
  m.history.mockResolvedValue([{ headline: "Old", text: "Story" }]);
  m.desk.mockReturnValue({ offer, close });
  m.write.mockResolvedValue([saved, held, open]);
  const deadline = Date.now() + 51000;
  const out = await writeStoriesPhase({ id: "j1", state: {} } as never, artist, deadline);
  expect(m.desk).toHaveBeenCalledWith(artist, [{ headline: "Old", text: "Story" }]);
  expect(m.write).toHaveBeenCalledWith(found, deadline, offer);
  expect(close).toHaveBeenCalledWith(deadline - 1000);
  const { state } = m.save.mock.calls[0][2];
  expect(
    state.drafts.map((d: { citIndex: number; told?: boolean }) => [d.citIndex, d.told]),
  ).toEqual([
    [1, true],
    [3, undefined],
  ]);
  expect(state.storyEvidence).toEqual({ s2: "d:1:5" });
  expect(state.storyDiagnostics.rejections).toEqual([
    { draftIndex: 1, kind: "artist", citIndex: 2, reason: "editorial_hold" },
  ]);
  expect(out.progress).toMatch(/Saved 1 as written\. Kept 1 of 3 drafts/);
});

it("keeps the first story's receipt with the job and reports its passage as told", async () => {
  m.first.mockResolvedValue({ index: 4, id: "s1", key: "d:0:9" });
  m.gather.mockImplementation(async (_a, _n, _t, first) => {
    expect(await first([{ index: 4 }], 9000)).toBe(4);
    return research;
  });
  const out = await writeStoriesPhase({ id: "j1", state: {} } as never, artist);
  expect(m.first).toHaveBeenCalledWith(artist, [{ index: 4 }], 9000);
  expect(m.save.mock.calls[0][2].state.storyEvidence).toEqual({ s1: "d:0:9" });
  expect(out.progress).toMatch(/first story/i);
});
