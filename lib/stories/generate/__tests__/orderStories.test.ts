import { describe, it, expect } from "vitest";
import { orderStories } from "@/lib/stories/generate/orderStories";
import type { StoryDraft } from "@/lib/stories/generate/types";

const c = (kind: StoryDraft["kind"], url: string) => ({
  draft: { kind, headline: url, text: "", citIndex: 1, recommendedArtist: null },
  page: { index: 1, url, title: "", text: "", image: null },
});

describe("orderStories", () => {
  it("for the artist: artist stories first, two of each, one story per page", () => {
    const out = orderStories(
      [
        c("discovery", "d1"),
        c("artist", "a1"),
        c("artist", "a1"),
        c("artist", "a2"),
        c("artist", "a3"),
        c("discovery", "d2"),
        c("discovery", "d3"),
      ],
      "artist",
    );
    expect(out.map(x => x.page.url)).toEqual(["a1", "a2", "d1", "d2"]);
  });

  it("for a track, TV's shape: one artist, one track, one discovery story", () => {
    const out = orderStories(
      [
        c("track", "t1"),
        c("artist", "a1"),
        c("artist", "a2"),
        c("track", "t2"),
        c("discovery", "d1"),
        c("discovery", "d2"),
      ],
      "track",
    );
    expect(out.map(x => x.page.url)).toEqual(["a1", "t1", "d1"]);
  });

  it("for a track with no supported track story, a second artist story takes its place (TV's context story)", () => {
    const out = orderStories([c("artist", "a1"), c("artist", "a2"), c("discovery", "d1")], "track");
    expect(out.map(x => x.page.url)).toEqual(["a1", "a2", "d1"]);
  });

  it("for an album, the same shape with an album story", () => {
    const out = orderStories(
      [c("album", "b1"), c("artist", "a1"), c("discovery", "d1"), c("track", "t1")],
      "album",
    );
    expect(out.map(x => [x.draft.kind, x.page.url])).toEqual([
      ["artist", "a1"],
      ["album", "b1"],
      ["discovery", "d1"],
    ]);
  });

  it("drops a track or album story from an artist run", () => {
    const out = orderStories([c("track", "t1"), c("artist", "a1")], "artist");
    expect(out.map(x => x.page.url)).toEqual(["a1"]);
  });
});
