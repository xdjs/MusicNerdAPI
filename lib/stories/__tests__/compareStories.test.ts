import { describe, it, expect } from "vitest";
import { compareStories } from "@/lib/stories/compareStories";

const at = (kind: string, created_at: string) => ({ kind, created_at });

describe("compareStories", () => {
  it("puts the newest stories first", () => {
    const old = at("artist", "2026-12-08T15:04:05Z");
    const fresh = at("support", "2026-12-10T15:04:05Z");
    expect([old, fresh].sort(compareStories)).toEqual([fresh, old]);
  });

  it("orders stories added together artist, then discovery, then support", () => {
    const t = "2026-12-10T15:04:05Z";
    const set = [at("support", t), at("discovery", t), at("artist", t)];
    expect(set.sort(compareStories).map(s => s.kind)).toEqual(["artist", "discovery", "support"]);
  });

  it("orders a track's or album's stories as TV does: artist, track or album, discovery, support", () => {
    const t = "2026-12-10T15:04:05Z";
    const set = [at("support", t), at("discovery", t), at("track", t), at("artist", t)];
    expect(set.sort(compareStories).map(s => s.kind)).toEqual([
      "artist",
      "track",
      "discovery",
      "support",
    ]);
    expect([at("discovery", t), at("album", t)].sort(compareStories)[0].kind).toBe("album");
  });

  it("compares Date values as well as strings", () => {
    const a = { kind: "artist", created_at: new Date("2026-12-08T00:00:00Z") };
    const b = { kind: "artist", created_at: new Date("2026-12-10T00:00:00Z") };
    expect([a, b].sort(compareStories)).toEqual([b, a]);
  });
});
