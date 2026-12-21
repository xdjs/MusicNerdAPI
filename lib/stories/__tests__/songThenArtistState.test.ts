import { expect, it } from "vitest";
import { songThenArtistState } from "@/lib/stories/songThenArtistState";

const job = { jobId: "j1" };
it.each([
  [{ state: "researching", ...job }, { state: "waiting" }, "researching"],
  [{ state: "ready" }, { state: "researching", ...job }, "researching"],
  [{ state: "none", ...job }, { state: "waiting" }, "researching"],
  [{ state: "ready" }, { state: "not_started" }, "ready"],
  [{ state: "none", ...job }, { state: "ready" }, "ready"],
  [{ state: "none", ...job }, { state: "failed", ...job }, "failed"],
  [{ state: "unconfirmed" }, { state: "none", ...job }, "none"],
  [{ state: "unconfirmed" }, { state: "not_started" }, "not_started"],
] as const)("song %o and artist %o are %s", (song, artist, state) => {
  expect(songThenArtistState({ song, artist })).toBe(state);
});
