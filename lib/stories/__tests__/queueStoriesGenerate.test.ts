import { describe, it, expect, vi, beforeEach } from "vitest";
import type { SQL } from "drizzle-orm";
import { renderSql } from "@/lib/db/__tests__/renderSql";

const execute = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({ db: { execute } }));
const { queueStoriesGenerate } = await import("@/lib/stories/queueStoriesGenerate");

beforeEach(() => execute.mockReset());

describe("queueStoriesGenerate", () => {
  it("returns the new job", async () => {
    execute.mockResolvedValueOnce([{ id: "j-new" }]);
    expect(await queueStoriesGenerate("a1")).toEqual({ jobId: "j-new", alreadyRunning: false });
    expect(execute).toHaveBeenCalledOnce();
  });

  it("returns the live job instead of queueing a second", async () => {
    execute.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: "j-live" }]);
    expect(await queueStoriesGenerate("a1")).toEqual({ jobId: "j-live", alreadyRunning: true });
  });

  it("throws when neither a new nor a live job can be found", async () => {
    execute.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    await expect(queueStoriesGenerate("a1")).rejects.toThrow();
  });

  it("queues the artist's stories with an empty state by default", async () => {
    execute.mockResolvedValueOnce([{ id: "j-new" }]);
    await queueStoriesGenerate("a1");
    expect(renderSql(execute.mock.calls[0][0] as SQL).params).toContain("{}");
  });

  it("carries the song's other artists in the job's state, once each and never the artist", async () => {
    execute.mockResolvedValueOnce([{ id: "j-new" }]);
    await queueStoriesGenerate("a1", undefined, ["a2", "a1", "a2", "a3"]);
    expect(renderSql(execute.mock.calls[0][0] as SQL).params).toContain(
      JSON.stringify({ credits: ["a2", "a3"] }),
    );
  });

  it("marks a job that researches its track as a song, only when there is a track", async () => {
    execute.mockResolvedValueOnce([{ id: "j-new" }]);
    await queueStoriesGenerate("a1", { track: "Bilongo", album: null }, [], true);
    expect(renderSql(execute.mock.calls[0][0] as SQL).params).toContain(
      JSON.stringify({ target: { track: "Bilongo", album: null }, about: "song" }),
    );
    execute.mockResolvedValueOnce([{ id: "j-new" }]);
    await queueStoriesGenerate("a1", undefined, [], true);
    expect(renderSql(execute.mock.calls[1][0] as SQL).params).toContain("{}");
  });

  it("carries the track and album in the job's state", async () => {
    execute.mockResolvedValueOnce([{ id: "j-new" }]);
    await queueStoriesGenerate("a1", { track: "Bilongo", album: null });
    const { text, params } = renderSql(execute.mock.calls[0][0] as SQL);
    expect(text).toMatch(/insert into artist_research_jobs \(artist_id, kind, state\)/);
    expect(params).toContain(JSON.stringify({ target: { track: "Bilongo", album: null } }));
  });
});
