import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({ gather: vi.fn(), write: vi.fn(), save: vi.fn() }));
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
    expect(m.gather).toHaveBeenCalledWith("a1", "Bio Ritmo", target);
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
    expect(m.gather).toHaveBeenCalledWith("a1", "Bio Ritmo", { track: null, album: null });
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
