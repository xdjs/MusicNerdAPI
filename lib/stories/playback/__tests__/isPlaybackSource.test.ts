import { expect, it } from "vitest";
import { isPlaybackSource } from "../isPlaybackSource";
import { source } from "./fixture";

it("requires a specific post for account text and a specific video for a description", () => {
  const post = {
    ...source,
    sourceKind: "social" as const,
    attribution: "shared_caption" as const,
    url: "https://www.instagram.com/reel/abcABC_2026/",
  };
  const video = {
    ...source,
    attribution: "video_description" as const,
    url: "https://www.youtube.com/watch?v=abcdefghijk",
  };
  expect(isPlaybackSource(source)).toBe(true);
  expect(isPlaybackSource(post)).toBe(true);
  expect(isPlaybackSource(video)).toBe(true);
  expect(isPlaybackSource({ ...video, url: "https://youtu.be/abcdefghijk" })).toBe(true);
  for (const r of [
    { ...post, attribution: "page" as const },
    { ...source, url: post.url },
    { ...source, url: "https://music.apple.com/us/song/info/22" },
    { ...source, url: video.url },
    { ...source, url: "https://m.youtube.com/watch?v=abcdefghijk" },
    { ...source, url: "https://foo.instagram.com/p/ABC/" },
    { ...source, url: "https://youtube.com/@artist" },
    { ...source, url: "https://www.instagram.com/artist/" },
    { ...post, url: "https://www.instagram.com/artist/" },
    { ...post, url: "https://something.example/p/ABCD" },
    { ...video, url: "https://www.youtube.com/watch?v=bad" },
    { ...video, url: "https://people.example/watch?v=abcdefghijk" },
    { ...source, url: "https://x.com/latest" },
    { ...source, url: "https://www.tiktok.com/@account/video/123" },
    { ...source, url: "https://www.facebook.com/person" },
    { ...source, url: "https://accounts.example/?key=hidden" },
  ])
    expect(isPlaybackSource(r), r.url).toBe(false);
});
