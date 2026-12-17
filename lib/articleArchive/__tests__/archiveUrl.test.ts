import { expect, it } from "vitest";
import { archiveUrl } from "../archiveUrl";
it("preserves publisher selectors, strips fragments and rejects uploads, credentials and feeds", () => {
  expect(archiveUrl("https://press.example/doc?id=43#image")).toBe(
    "https://press.example/doc?id=43",
  );
  for (const url of [
    "http://localhost/a",
    "http://127.0.0.1/article",
    "https://x.com/news/status/23",
    "https://example.com/m.pdf?view=1",
    "https://example.com/s?signature=secret",
    "https://example.org:8080/a",
    "https://example.org/storage/v1/object/public/test",
    "https://open.spotify.com/artist/1",
    "https://user@site.org/story",
    "https://example.com/?key=abc",
    "https://site.org/" + "a".repeat(2000),
  ])
    expect(archiveUrl(url)).toBeNull();
});
