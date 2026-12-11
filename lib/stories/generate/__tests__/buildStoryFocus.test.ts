import { describe, it, expect } from "vitest";
import { buildStoryFocus } from "@/lib/stories/generate/buildStoryFocus";

describe("buildStoryFocus", () => {
  it("writes about the artist with no track or album", () => {
    const f = buildStoryFocus("Bio Ritmo", undefined);
    expect(f.subject).toBe("Bio Ritmo");
    expect(f.focus).toContain("career turning point");
  });

  it("writes about the track, with its album as context, using TV's Curious track focus", () => {
    const f = buildStoryFocus("Bio Ritmo", { track: "Bilongo", album: "Puerta del Sur" });
    expect(f.subject).toBe('the track "Bilongo" by Bio Ritmo, from the album "Puerta del Sur"');
    expect(f.focus).toContain("The origin story of this track");
  });

  it("writes about the album", () => {
    const f = buildStoryFocus("Bio Ritmo", { track: null, album: "Puerta del Sur" });
    expect(f.subject).toBe('the album "Puerta del Sur" by Bio Ritmo');
    expect(f.focus).toContain("this album");
  });
});
