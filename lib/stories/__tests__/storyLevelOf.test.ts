import { describe, it, expect } from "vitest";
import { storyLevelOf } from "@/lib/stories/storyLevelOf";

describe("storyLevelOf", () => {
  it("is the track when there is one, with or without an album", () => {
    expect(storyLevelOf({ track: "Bilongo", album: "Puerta del Sur" })).toBe("track");
    expect(storyLevelOf({ track: "Bilongo", album: null })).toBe("track");
  });

  it("is the album when there is only an album", () => {
    expect(storyLevelOf({ track: null, album: "Puerta del Sur" })).toBe("album");
  });

  it("is the artist when there is neither", () => {
    expect(storyLevelOf({ track: null, album: null })).toBe("artist");
  });
});
