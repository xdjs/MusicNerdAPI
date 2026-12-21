import { beforeEach, expect, it, vi } from "vitest";

const recording = vi.hoisted(() => vi.fn());
vi.mock("@/lib/recordings/recordingArtists", () => ({ recordingArtists: recording }));
const { recordingIsArtists } = await import("@/lib/stories/recordingIsArtists");
const { recordingCreditsOf } = await import("@/lib/stories/recordingCreditsOf");

const ISRC = "NL8RL2622115";
const found = {
  title: "Rush (feat. Parris)",
  artists: [{ id: "a1" }, { id: "a2" }],
  via: "deezer",
};
beforeEach(() => {
  recording.mockReset().mockResolvedValue(found);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

it("confirms a song that is this artist's and has this title, and answers with the service's title", async () => {
  expect(await recordingIsArtists(ISRC, "a2", "rush")).toBe("Rush");
  expect(await recordingIsArtists(ISRC, "a3", "rush")).toBeNull();
  expect(await recordingIsArtists(ISRC, "a1", "Hurry")).toBeNull();
  expect(await recordingIsArtists(ISRC, "a1", "???")).toBeNull();
});

it("confirms nothing for an unknown recording or an outage", async () => {
  recording.mockResolvedValue(null);
  expect(await recordingIsArtists(ISRC, "a1", "rush")).toBeNull();
  expect(await recordingCreditsOf(ISRC)).toEqual([]);
  recording.mockRejectedValue(new Error("down"));
  expect(await recordingIsArtists(ISRC, "a1", "rush")).toBeNull();
  expect(await recordingCreditsOf(ISRC)).toEqual([]);
});

it("lists the recording's artists in credit order", async () => {
  expect(await recordingCreditsOf(ISRC)).toEqual(["a1", "a2"]);
});
