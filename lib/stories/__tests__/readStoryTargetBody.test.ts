import { describe, it, expect } from "vitest";
import { readStoryTargetBody } from "@/lib/stories/readStoryTargetBody";

const req = (body?: string) => new Request("https://api/x", { method: "POST", body });

describe("readStoryTargetBody", () => {
  it("is the artist level with no body", async () => {
    expect(await readStoryTargetBody(req())).toEqual({ track: null, album: null, with: [] });
  });

  it("reads the track and album", async () => {
    expect(await readStoryTargetBody(req('{"album":"Puerta del Sur"}'))).toEqual({
      track: null,
      album: "Puerta del Sur",
      with: [],
    });
  });

  it("reads the other artists credited on the song, at most five", async () => {
    const id = (n: number) => `10000000-0000-4000-8000-00000000000${n}`;
    expect(await readStoryTargetBody(req(JSON.stringify({ with: [id(1), id(2)] })))).toEqual({
      track: null,
      album: null,
      with: [id(1), id(2)],
    });
    expect(
      await readStoryTargetBody(req(JSON.stringify({ with: [1, 2, 3, 4, 5, 6].map(id) }))),
    ).toBeNull();
    expect(await readStoryTargetBody(req('{"with":["not-an-id"]}'))).toBeNull();
  });

  it("is null for a body that isn't JSON or doesn't fit", async () => {
    expect(await readStoryTargetBody(req("{"))).toBeNull();
    expect(await readStoryTargetBody(req('{"track":5}'))).toBeNull();
    expect(await readStoryTargetBody(req("[]"))).toBeNull();
  });
});
