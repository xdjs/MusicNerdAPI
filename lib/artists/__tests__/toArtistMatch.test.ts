import { describe, expect, it } from "vitest";
import { toArtistMatch } from "@/lib/artists/toArtistMatch";

describe("toArtistMatch", () => {
  it("keeps the identity and adds the musicnerd.net profile url", () => {
    const local = {
      id: "a1",
      name: "Star Moles",
      spotify: null,
      deezer: "9",
      imageUrl: "i",
      x: "y",
    };
    expect(toArtistMatch(local as never)).toEqual({
      id: "a1",
      name: "Star Moles",
      spotify: null,
      deezer: "9",
      imageUrl: "i",
      url: "https://musicnerd.net/artist/a1",
    });
  });
});
