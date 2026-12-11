import { describe, it, expect } from "vitest";
import { jobTargetOf } from "@/lib/stories/generate/jobTargetOf";

describe("jobTargetOf", () => {
  it("reads the track and album the job was queued with", () => {
    expect(jobTargetOf({ target: { track: "Bilongo", album: null } })).toEqual({
      track: "Bilongo",
      album: null,
    });
  });

  it("is the artist's stories for an empty or unreadable state", () => {
    expect(jobTargetOf({})).toEqual({ track: null, album: null });
    expect(jobTargetOf({ target: "x" })).toEqual({ track: null, album: null });
  });
});
