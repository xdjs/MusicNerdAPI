import { describe, it, expect } from "vitest";
import { orderSongStories } from "@/lib/stories/generate/orderSongStories";
import type { StoryDraft } from "@/lib/stories/generate/types";

const c = (kind: StoryDraft["kind"], url: string) => ({
  draft: { kind, headline: url, text: "", citIndex: 1, recommendedArtist: null },
  page: { index: 1, url, title: "", text: "", image: null },
});

describe("orderSongStories", () => {
  it("keeps TV's shape: one artist, one track, one discovery story", () => {
    const out = orderSongStories(
      [
        c("track", "t1"),
        c("artist", "a1"),
        c("artist", "a2"),
        c("track", "t2"),
        c("discovery", "d1"),
      ],
      "track",
    );
    expect(out.map(x => x.page.url)).toEqual(["a1", "t1", "d1"]);
  });

  it("puts a second artist story in the track's place when none is supported (TV's context)", () => {
    const out = orderSongStories(
      [c("artist", "a1"), c("artist", "a2"), c("discovery", "d1")],
      "track",
    );
    expect(out.map(x => x.page.url)).toEqual(["a1", "a2", "d1"]);
  });

  it("never keeps two stories on one page", () => {
    const out = orderSongStories([c("artist", "p"), c("album", "p"), c("discovery", "d")], "album");
    expect(out.map(x => x.draft.kind)).toEqual(["artist", "discovery"]);
  });
});
