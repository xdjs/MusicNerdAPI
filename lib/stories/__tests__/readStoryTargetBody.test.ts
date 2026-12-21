import { describe, it, expect } from "vitest";
import { readStoryTargetBody } from "@/lib/stories/readStoryTargetBody";

const req = (body?: string) => new Request("https://api/x", { method: "POST", body });

describe("readStoryTargetBody", () => {
  it("is the artist level with no body", async () => {
    expect(await readStoryTargetBody(req())).toEqual({
      track: null,
      album: null,
      song: null,
      isrc: null,
      aboutSong: false,
      thenArtist: false,
    });
  });

  it("reads the track and album", async () => {
    expect(await readStoryTargetBody(req('{"album":"Puerta del Sur"}'))).toEqual({
      track: null,
      album: "Puerta del Sur",
      song: null,
      isrc: null,
      aboutSong: false,
      thenArtist: false,
    });
  });

  it("reads the song being played by its Spotify track ID, and nothing else about who is on it", async () => {
    const song = "4iV5W9uYEdYUVa79Axb7Rh";
    expect(await readStoryTargetBody(req(JSON.stringify({ song })))).toEqual({
      track: null,
      album: null,
      song,
      isrc: null,
      aboutSong: false,
      thenArtist: false,
    });
    expect(await readStoryTargetBody(req('{"song":"not a track id"}'))).toBeNull();
    expect(
      await readStoryTargetBody(req('{"with":["10000000-0000-4000-8000-000000000002"]}')),
    ).toBeNull();
  });

  it("reads a request for stories about a song, which needs its title and its Spotify track", async () => {
    const song = "4iV5W9uYEdYUVa79Axb7Rh";
    expect(
      await readStoryTargetBody(req(JSON.stringify({ track: "Bilongo", about: "song", song }))),
    ).toEqual({
      track: "Bilongo",
      album: null,
      song,
      isrc: null,
      aboutSong: true,
      thenArtist: false,
    });
    // A listener on another service has only the recording's code.
    const isrc = "NL8RL2622115";
    expect(
      await readStoryTargetBody(req(JSON.stringify({ track: "Bilongo", about: "song", isrc }))),
    ).toEqual({
      track: "Bilongo",
      album: null,
      song: null,
      isrc,
      aboutSong: true,
      thenArtist: false,
    });
    // `then: "artist"` follows a song: the artist's stories once the song has nothing more.
    expect(
      await readStoryTargetBody(
        req(JSON.stringify({ track: "Bilongo", about: "song", isrc, then: "artist" })),
      ),
    ).toMatchObject({ aboutSong: true, thenArtist: true });
    expect(await readStoryTargetBody(req('{"then":"artist"}'))).toBeNull();
    expect(await readStoryTargetBody(req('{"track":"Bilongo","then":"artist"}'))).toBeNull();
    expect(
      await readStoryTargetBody(
        req(JSON.stringify({ track: "Bilongo", about: "song", isrc, then: "album" })),
      ),
    ).toBeNull();
    expect(await readStoryTargetBody(req('{"isrc":"not a code"}'))).toBeNull();
    expect(await readStoryTargetBody(req('{"track":"Bilongo","about":"song"}'))).toBeNull();
    expect(await readStoryTargetBody(req(JSON.stringify({ about: "song", song })))).toBeNull();
    expect(await readStoryTargetBody(req('{"track":"Bilongo","about":"album"}'))).toBeNull();
  });

  it("is null for a body that isn't JSON or doesn't fit", async () => {
    expect(await readStoryTargetBody(req("{"))).toBeNull();
    expect(await readStoryTargetBody(req('{"track":5}'))).toBeNull();
    expect(await readStoryTargetBody(req("[]"))).toBeNull();
  });
});
