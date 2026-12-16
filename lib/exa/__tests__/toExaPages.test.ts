import { describe, it, expect } from "vitest";
import { toExaPages } from "@/lib/exa/toExaPages";

describe("toExaPages", () => {
  it("keeps results with a URL and text, asking for any image over https", () => {
    expect(
      toExaPages({
        results: [
          { url: "https://a.com", title: "A", text: "Body", image: "https://a.com/i.jpg" },
          { url: "https://b.com", text: "Body", image: "http://b.com/i.jpg" },
          { url: "https://d.com", text: "Body", image: "data:image/png;base64,x" },
          { url: "https://c.com", text: "  " },
          { title: "no url", text: "x" },
        ],
      }),
    ).toEqual([
      { url: "https://a.com", title: "A", text: "Body", image: "https://a.com/i.jpg" },
      { url: "https://b.com", title: "", text: "Body", image: "https://b.com/i.jpg" },
      { url: "https://d.com", title: "", text: "Body", image: null },
    ]);
  });

  it("is empty for a body without results", () => {
    expect(toExaPages(null)).toEqual([]);
    expect(toExaPages({ results: "x" })).toEqual([]);
  });
});
