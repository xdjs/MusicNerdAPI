import { describe, it, expect } from "vitest";
import { storyTargetSchema } from "@/lib/stories/storyTargetSchema";

describe("storyTargetSchema", () => {
  it("trims the titles and fills the missing one with null", () => {
    expect(storyTargetSchema.parse({ track: " Bilongo " })).toEqual({
      track: "Bilongo",
      album: null,
    });
  });

  it("is the artist level when nothing is sent", () => {
    expect(storyTargetSchema.parse({})).toEqual({ track: null, album: null });
  });

  it("treats an empty or blank title as not sent", () => {
    expect(storyTargetSchema.parse({ track: "", album: "  " })).toEqual({
      track: null,
      album: null,
    });
  });

  it("rejects a title over 200 characters, a non-string and unknown fields", () => {
    expect(storyTargetSchema.safeParse({ track: "x".repeat(201) }).success).toBe(false);
    expect(storyTargetSchema.safeParse({ album: 5 }).success).toBe(false);
    expect(storyTargetSchema.safeParse({ artist: "x" }).success).toBe(false);
  });
});
