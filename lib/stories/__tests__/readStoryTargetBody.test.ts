import { describe, it, expect } from "vitest";
import { readStoryTargetBody } from "@/lib/stories/readStoryTargetBody";

const req = (body?: string) => new Request("https://api/x", { method: "POST", body });

describe("readStoryTargetBody", () => {
  it("is the artist level with no body", async () => {
    expect(await readStoryTargetBody(req())).toEqual({ track: null, album: null, song: null });
  });

  it("reads the track and album", async () => {
    expect(await readStoryTargetBody(req('{"album":"Puerta del Sur"}'))).toEqual({
      track: null,
      album: "Puerta del Sur",
      song: null,
    });
  });

  it("reads the song being played by its Spotify track ID, and nothing else about who is on it", async () => {
    const song = "4iV5W9uYEdYUVa79Axb7Rh";
    expect(await readStoryTargetBody(req(JSON.stringify({ song })))).toEqual({
      track: null,
      album: null,
      song,
    });
    expect(await readStoryTargetBody(req('{"song":"not a track id"}'))).toBeNull();
    expect(
      await readStoryTargetBody(req('{"with":["10000000-0000-4000-8000-000000000002"]}')),
    ).toBeNull();
  });

  it("is null for a body that isn't JSON or doesn't fit", async () => {
    expect(await readStoryTargetBody(req("{"))).toBeNull();
    expect(await readStoryTargetBody(req('{"track":5}'))).toBeNull();
    expect(await readStoryTargetBody(req("[]"))).toBeNull();
  });
});
