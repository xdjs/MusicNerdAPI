import { beforeEach, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

const m = vi.hoisted(() => ({ auth: vi.fn(), linked: vi.fn(), recording: vi.fn(), save: vi.fn() }));
vi.mock("@/lib/auth/authenticateRequest", () => ({ authenticateRequest: m.auth }));
vi.mock("@/lib/recordings/artistsByPlatformIds", () => ({ artistsByPlatformIds: m.linked }));
vi.mock("@/lib/recordings/recordingArtists", () => ({ recordingArtists: m.recording }));
vi.mock("@/lib/recordings/saveAppleLink", () => ({ saveAppleLink: m.save }));
const { getRecordingArtistsHandler } = await import("@/lib/recordings/getRecordingArtistsHandler");

const ISRC = "NL8RL2622115";
const artist = (id: string) => ({ id, name: id, spotify: null, deezer: null });
const get = (query = "", isrc = ISRC) =>
  getRecordingArtistsHandler(new Request(`https://api/x${query}`), isrc);

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  m.auth.mockResolvedValue({ userId: "u1" });
  m.linked.mockResolvedValue(new Map());
  m.recording.mockResolvedValue({ title: "rush", artists: [artist("a")], via: "deezer" });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

it("answers from saved Apple Music links alone when every artist on the song has one", async () => {
  m.linked.mockResolvedValue(
    new Map([
      ["222", artist("a")],
      ["333", artist("b")],
    ]),
  );
  const res = await get("?apple=333,222&song=111&storefront=us");
  expect(await res.json()).toEqual({
    status: "ok",
    artists: [artist("b"), artist("a")],
    via: "apple_music",
  });
  expect(m.linked).toHaveBeenCalledWith("apple_music", ["333", "222"]);
  expect(m.recording).not.toHaveBeenCalled();
  expect(m.save).not.toHaveBeenCalled();
});

it("follows the recording's code otherwise, and saves the link for a song with one Apple artist", async () => {
  const res = await get("?apple=222&song=111&storefront=us");
  expect(await res.json()).toEqual({ status: "ok", artists: [artist("a")], via: "deezer" });
  expect(m.recording).toHaveBeenCalledWith(ISRC);
  expect(m.save).toHaveBeenCalledWith(expect.objectContaining({ via: "deezer" }), ISRC, {
    song: "111",
    artist: "222",
    storefront: "us",
  });
  // Without the song and storefront, or with a shared credit, nothing is saved.
  m.save.mockClear();
  await get("?apple=222");
  await get("?apple=222,333&song=111&storefront=us");
  await get();
  expect(m.save).not.toHaveBeenCalled();
});

it("answers with nobody for an unknown recording, 503 on an outage, and 400 for bad input", async () => {
  m.recording.mockResolvedValue(null);
  expect(await (await get()).json()).toEqual({ status: "ok", artists: [], via: null });
  m.recording.mockRejectedValue(new Error("down"));
  expect((await get()).status).toBe(503);
  for (const res of [
    get("", "nope"),
    get("?apple=abc"),
    get("?apple=1,2,3,4,5,6,7"),
    get("?song=x"),
    get("?storefront=USA"),
  ])
    expect((await res).status).toBe(400);
});

it("needs a signed-in caller", async () => {
  m.auth.mockResolvedValue(NextResponse.json({ status: "error" }, { status: 401 }));
  expect((await get()).status).toBe(401);
  expect(m.linked).not.toHaveBeenCalled();
});
