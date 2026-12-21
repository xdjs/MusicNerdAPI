import { expect, it } from "vitest";
import { ARTIST, VIEW, m, req } from "./postArtistStoriesMocks";

const { postArtistStoriesHandler } = await import("@/lib/stories/postArtistStoriesHandler");

it("reads the stories for the title the caller sent, after queueing", async () => {
  const body = JSON.stringify({ track: "Bilongo", album: "Puerta del Sur" });
  const res = await postArtistStoriesHandler(req(body), ARTIST);
  expect(res.status).toBe(202);
  expect(m.read).toHaveBeenCalledWith(
    ARTIST,
    { track: "Bilongo", album: "Puerta del Sur" },
    "grouped",
  );
  expect(m.queue.mock.invocationCallOrder[0]).toBeLessThan(m.read.mock.invocationCallOrder[0]);
});

it("starts nothing within 10 minutes of a finished job for the same title", async () => {
  m.recent.mockResolvedValue(true);
  m.read.mockResolvedValue({ ...VIEW, generating: false });
  const res = await postArtistStoriesHandler(req('{"album":"Puerta del Sur"}'), ARTIST);
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ status: "ok", artistId: ARTIST, ...VIEW, generating: false });
  expect(m.recent).toHaveBeenCalledWith(ARTIST, { track: null, album: "Puerta del Sur" });
  expect(m.queue).not.toHaveBeenCalled();
});

it("checks the window against the song's own title for a song job", async () => {
  m.real.mockResolvedValue("Remind Me to Forget");
  m.researched.mockResolvedValue(false);
  m.recent.mockResolvedValue(true);
  const body = '{"track":"remind me","about":"song","song":"4iV5W9uYEdYUVa79Axb7Rh"}';
  expect((await postArtistStoriesHandler(req(body), ARTIST)).status).toBe(200);
  expect(m.recent).toHaveBeenCalledWith(ARTIST, { track: "Remind Me to Forget", album: null });
  expect(m.read).toHaveBeenCalledWith(ARTIST, { track: "remind me", album: null }, "grouped");
});
