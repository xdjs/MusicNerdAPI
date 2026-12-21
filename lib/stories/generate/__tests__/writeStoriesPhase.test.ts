import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({ gather: vi.fn(), write: vi.fn(), save: vi.fn(), first: vi.fn() }));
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
    expect(m.gather).toHaveBeenCalledWith("a1", "Bio Ritmo", target, expect.any(Function), false);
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
      false,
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
  expect(m.write).toHaveBeenCalledWith(research, deadline);
});

it("keeps the first story's receipt with the job and reports its passage as told", async () => {
  m.first.mockResolvedValue([
    { index: 4, id: "s1", key: "d:0:9" },
    { index: 6, id: "s2", key: "e:0:9" },
  ]);
  m.gather.mockImplementation(async (_a, _n, _t, first) => {
    expect(await first([{ index: 4 }], 9000, ["Told about a song"])).toEqual([4, 6]);
    return research;
  });
  const out = await writeStoriesPhase({ id: "j1", state: {} } as never, artist);
  expect(m.first).toHaveBeenCalledWith(
    artist,
    [{ index: 4 }],
    9000,
    ["Told about a song"],
    undefined,
  );
  expect(m.save.mock.calls[0][2].state.storyEvidence).toEqual({ s1: "d:0:9", s2: "e:0:9" });
  expect(out.progress).toMatch(/Saved 2 first/);
});

it("carries the song's other artists from the queued state to the check", async () => {
  const credits = ["10000000-0000-4000-8000-000000000002"];
  await writeStoriesPhase({ id: "j1", state: { credits } } as never, artist);
  expect(m.save.mock.calls[0][2].state.credits).toEqual(credits);
  m.save.mockClear();
  await writeStoriesPhase({ id: "j1", state: {} } as never, artist);
  expect(m.save.mock.calls[0][2].state).not.toHaveProperty("credits");
});

it("researches a song job as a song and tells what it finds as the song's stories", async () => {
  const target = { track: "Remind Me to Forget", album: null };
  m.gather.mockResolvedValue({ ...research, target, passageCount: 3, citations: [{ index: 1 }] });
  m.write.mockResolvedValue([
    { kind: "artist", citIndex: 1, headline: "Kygo cut it in a day", text: "With Miguel." },
  ]);
  await writeStoriesPhase({ id: "j1", state: { target, about: "song" } } as never, artist);
  expect(m.gather).toHaveBeenCalledWith("a1", "Bio Ritmo", target, expect.any(Function), true);
  expect(m.save.mock.calls[0][2].state.drafts).toEqual([
    expect.objectContaining({ kind: "track", headline: "Kygo cut it in a day" }),
  ]);
});
