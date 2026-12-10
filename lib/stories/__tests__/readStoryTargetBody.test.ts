import { describe, it, expect } from "vitest";
import { readStoryTargetBody } from "@/lib/stories/readStoryTargetBody";

const req = (body?: string) => new Request("https://api/x", { method: "POST", body });

describe("readStoryTargetBody", () => {
  it("is the artist level with no body", async () => {
    expect(await readStoryTargetBody(req())).toEqual({ track: null, album: null });
  });

  it("reads the track and album", async () => {
    expect(await readStoryTargetBody(req('{"album":"Puerta del Sur"}'))).toEqual({
      track: null,
      album: "Puerta del Sur",
    });
  });

  it("is null for a body that isn't JSON or doesn't fit", async () => {
    expect(await readStoryTargetBody(req("{"))).toBeNull();
    expect(await readStoryTargetBody(req('{"track":5}'))).toBeNull();
    expect(await readStoryTargetBody(req("[]"))).toBeNull();
  });
});
