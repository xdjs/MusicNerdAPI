import { describe, it, expect } from "vitest";
import { pickCounterpartUrl } from "@/lib/musicbrainz/pickCounterpartUrl";

const spotifyId = "4Z8W4fKeB5YxbusRsdQVPb";
const spotifyUrl = `https://open.spotify.com/artist/${spotifyId}`;
const source = { platform: "spotify" as const, platformId: spotifyId, url: spotifyUrl };

describe("pickCounterpartUrl", () => {
  it("returns the one target profile", () => {
    expect(
      pickCounterpartUrl([spotifyUrl, "https://www.deezer.com/artist/399"], source, "deezer"),
    ).toEqual({ platformId: "399", url: "https://www.deezer.com/artist/399" });
  });

  it("abstains without the source URL, with two target ids, or with no target", () => {
    expect(pickCounterpartUrl(["https://www.deezer.com/artist/399"], source, "deezer")).toBeNull();
    expect(
      pickCounterpartUrl(
        [spotifyUrl, "https://www.deezer.com/artist/399", "https://www.deezer.com/artist/400"],
        source,
        "deezer",
      ),
    ).toBeNull();
    expect(pickCounterpartUrl([spotifyUrl], source, "deezer")).toBeNull();
  });
});
