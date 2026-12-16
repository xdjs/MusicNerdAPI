import { describe, it, expect } from "vitest";
import { withoutKnownStories } from "@/lib/stories/generate/withoutKnownStories";
import type { NewStory } from "@/lib/stories/generate/types";

const story = (kind: NewStory["kind"], sourceUrl: string | null, ctaUrl: string | null) =>
  ({
    kind,
    headline: "H",
    text: "T",
    sourceUrl,
    sourceTitle: null,
    imageUrl: null,
    ctaLabel: null,
    ctaUrl,
  }) as NewStory;

describe("withoutKnownStories", () => {
  it("keeps stories on pages the artist has no story about", () => {
    const fresh = [story("artist", "https://a.example/new", null)];
    expect(
      withoutKnownStories(fresh, [{ source_url: "https://a.example/old", cta_url: null }]),
    ).toEqual(fresh);
  });

  it("drops an artist or discovery story citing a page already used", () => {
    const known = [{ source_url: "https://a.example/1", cta_url: "https://play.example/x" }];
    const out = withoutKnownStories(
      [
        story("artist", "https://a.example/1", null),
        story("discovery", "https://a.example/2", "https://play.example/x"),
      ],
      known,
    );
    expect(out.map(s => s.sourceUrl)).toEqual(["https://a.example/2"]);
  });

  it("drops a support story whose link is already used", () => {
    const known = [{ source_url: null, cta_url: "https://artist.bandcamp.com" }];
    expect(
      withoutKnownStories([story("support", null, "https://artist.bandcamp.com")], known),
    ).toEqual([]);
    expect(
      withoutKnownStories([story("support", null, "https://patreon.com/artist")], known),
    ).toHaveLength(1);
  });
});
