import { describe, it, expect } from "vitest";
import { loreCitations } from "@/lib/stories/generate/loreCitations";

describe("loreCitations", () => {
  it("keeps numbered sources with a web page, under the Lore's own numbers", () => {
    expect(
      loreCitations([
        { id: 1, kind: "interview", label: "Q&A", url: null },
        { id: 2, kind: "vault", label: "NPR", url: "https://npr.org/a" },
        { id: 3, kind: "vault", url: "http://b.com" },
        { id: "4", url: "https://c.com" },
        "junk",
      ]),
    ).toEqual([
      { index: 2, url: "https://npr.org/a", title: "NPR", text: "", image: null },
      { index: 3, url: "http://b.com", title: "", text: "", image: null },
    ]);
  });

  it("is empty for a column that isn't a list", () => {
    expect(loreCitations(null)).toEqual([]);
    expect(loreCitations({})).toEqual([]);
  });
});
