import { describe, expect, it } from "vitest";
import { withProfileUrl } from "@/lib/artists/withProfileUrl";

describe("withProfileUrl", () => {
  it("keeps the artist and adds its musicnerd.net profile url", () => {
    const artist = { id: "a1", name: "Star Moles", deezer: "9" };
    expect(withProfileUrl(artist as never)).toEqual({
      ...artist,
      url: "https://musicnerd.net/artist/a1",
    });
  });
});
