import { describe, it, expect } from "vitest";
import { orderStories } from "@/lib/stories/generate/orderStories";

const c = (kind: "artist" | "discovery", url: string) => ({
  draft: { kind, headline: url, text: "", citIndex: 1, recommendedArtist: null },
  page: { index: 1, url, title: "", text: "", image: null },
});

describe("orderStories", () => {
  it("puts artist stories first, two of each, one story per page", () => {
    const out = orderStories([
      c("discovery", "d1"),
      c("artist", "a1"),
      c("artist", "a1"),
      c("artist", "a2"),
      c("artist", "a3"),
      c("discovery", "d2"),
      c("discovery", "d3"),
    ]);
    expect(out.map(x => x.page.url)).toEqual(["a1", "a2", "d1", "d2"]);
  });
});
