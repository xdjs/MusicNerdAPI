import { expect, it } from "vitest";
import { isPlaybackUrl } from "../isPlaybackUrl";
it("keeps only public HTTPS destinations without credentials or signed tokens", () => {
  for (const bad of [
    "http://news.example/story",
    "ftp://ftp.example",
    "https://u:p@sample.example",
    "https://localhost/x",
    "https://127.0.0.1",
    "https://[::1]/",
    "https://a.local/",
    "https://a.invalid/login",
    "https://news.example/?access_token=a",
    "https://news.example/?sig=xyz",
    "https://news.example/secret#token=key",
    "https://news.example:8000/p",
    "https://bad.example/a\nb",
  ]) {
    expect(isPlaybackUrl(bad), bad).toBe(false);
  }
  expect(isPlaybackUrl("https://www.youtube.com/watch?v=abcdefghijk&t=92")).toBe(true);
  expect(isPlaybackUrl("https://www.instagram.com/p/ABCdefG/")).toBe(true);
});
