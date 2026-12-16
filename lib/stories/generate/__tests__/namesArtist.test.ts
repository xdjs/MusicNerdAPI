import { describe, it, expect } from "vitest";
import { namesArtist } from "@/lib/stories/generate/namesArtist";

describe("namesArtist", () => {
  it("matches the whole name, any case, across spaces", () => {
    expect(namesArtist("A show by BIO  RITMO in Richmond", "Bio Ritmo")).toBe(true);
    expect(namesArtist("Bio Ritmo.", "Bio Ritmo")).toBe(true);
  });

  it("rejects a partial word or a missing name", () => {
    expect(namesArtist("Bio Ritmos are", "Bio Ritmo")).toBe(false);
    expect(namesArtist("Ritmo alone", "Bio Ritmo")).toBe(false);
    expect(namesArtist("anything", " ")).toBe(false);
  });
});
