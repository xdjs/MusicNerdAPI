import { describe, it, expect } from "vitest";
import { buildStoriesPrompt } from "@/lib/stories/generate/buildStoriesPrompt";

const citations = [
  { index: 1, url: "https://npr.org/a", title: "NPR", text: "", image: null },
  { index: 2, url: "https://x.com/b", title: "B", text: "Page body", image: null },
];

describe("buildStoriesPrompt", () => {
  it("carries the Lore, the citations, the rules and the task", () => {
    const p = buildStoriesPrompt({
      artistName: "Bio Ritmo",
      lore: "Formed in 1991 [1].",
      citations,
    });
    expect(p).toContain("Bio Ritmo's LORE");
    expect(p).toContain("Formed in 1991 [1].");
    expect(p).toContain("[CIT 1] NPR — https://npr.org/a");
    expect(p).toContain("[CIT 2] B — https://x.com/b\nPage body");
    expect(p).toContain("WRITING RULES — NON-NEGOTIABLE:");
    expect(p).toContain("Do NOT recommend artists who share ANY part of Bio Ritmo's name.");
    expect(p).toContain("'Similar vibe' is forbidden");
    expect(p).toContain('Write 2 "artist" stories and 2 "discovery" stories.');
  });

  it("leaves the Lore block out when there is no Lore", () => {
    expect(buildStoriesPrompt({ artistName: "X", lore: " ", citations })).not.toContain("LORE");
  });

  it("asks for stories about the track when the research has one", () => {
    const p = buildStoriesPrompt({
      artistName: "Bio Ritmo",
      lore: "",
      citations,
      target: { track: "Bilongo", album: null },
    });
    expect(p).toContain('short stories about the track "Bilongo" by Bio Ritmo');
    expect(p).toContain(
      '1 "artist" story about Bio Ritmo, 1 "track" story about the track "Bilongo" by Bio Ritmo, and 1 "discovery" story',
    );
    expect(p).toContain('write a second "artist" story instead');
    expect(p).toContain("The origin story of this track");
    expect(p).not.toContain('"artist" stories here are about');
  });
});
