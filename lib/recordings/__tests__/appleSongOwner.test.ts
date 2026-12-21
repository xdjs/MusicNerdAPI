import { afterEach, expect, it, vi } from "vitest";
import { appleSongOwner } from "@/lib/recordings/appleSongOwner";

const reply = (body: unknown, status = 200) =>
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(body, { status })));
afterEach(() => vi.unstubAllGlobals());
const song = {
  wrapperType: "track",
  trackId: 111,
  artistId: 222,
  trackName: "rush",
  artistName: "Pete Rango",
};

it("reads whose song it is from Apple's public lookup, in the listener's storefront", async () => {
  reply({ results: [song] });
  expect(await appleSongOwner("111", "us")).toEqual({
    artistId: "222",
    title: "rush",
    artistName: "Pete Rango",
  });
  expect(vi.mocked(fetch).mock.calls[0][0]).toBe(
    "https://itunes.apple.com/lookup?id=111&country=us",
  );
});

it("is null for another song, no song, a failure or an outage", async () => {
  reply({ results: [{ ...song, trackId: 999 }] });
  expect(await appleSongOwner("111", "us")).toBeNull();
  reply({ results: [] });
  expect(await appleSongOwner("111", "us")).toBeNull();
  reply({}, 500);
  expect(await appleSongOwner("111", "us")).toBeNull();
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
  expect(await appleSongOwner("111", "us")).toBeNull();
});
