import { describe, it, expect } from "vitest";
import { toStory } from "@/lib/stories/toStory";

const base = {
  id: "s1",
  position: 0,
  kind: "artist",
  headline: "H",
  text: "T",
  source_url: "https://example.com/a",
  source_title: "Example",
  image_url: null,
  cta_label: null,
  cta_url: null,
};

describe("toStory", () => {
  it("maps an artist story with its source and no button, numbered by its place in the list", () => {
    expect(toStory({ ...base, position: 7 }, 3)).toEqual({
      id: "s1",
      order: 3,
      kind: "artist",
      headline: "H",
      text: "T",
      source: { url: "https://example.com/a", title: "Example" },
      imageUrl: null,
      cta: null,
    });
  });

  it("maps a support story with no source and its button", () => {
    const story = toStory(
      {
        ...base,
        position: 4,
        kind: "support",
        source_url: null,
        source_title: null,
        cta_label: "Buy on Bandcamp",
        cta_url: "https://x.bandcamp.com",
      },
      2,
    );
    expect(story.source).toBeNull();
    expect(story.cta).toEqual({ label: "Buy on Bandcamp", url: "https://x.bandcamp.com" });
  });
});
