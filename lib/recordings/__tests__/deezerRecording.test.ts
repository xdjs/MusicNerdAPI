import { afterEach, expect, it, vi } from "vitest";
import { deezerRecording } from "@/lib/recordings/deezerRecording";

const reply = (body: unknown, status = 200) =>
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(body, { status })));
afterEach(() => vi.unstubAllGlobals());

it("reads a recording's title and artists, main artist first and each once", async () => {
  reply({
    title: "rush",
    artist: { id: 94933462 },
    contributors: [{ id: 5 }, { id: 94933462 }, { id: "7" }],
  });
  expect(await deezerRecording("NL8RL2622115")).toEqual({
    title: "rush",
    artistIds: ["94933462", "5", "7"],
  });
  expect(vi.mocked(fetch).mock.calls[0][0]).toBe("https://api.deezer.com/track/isrc:NL8RL2622115");
});

it("is null when Deezer has no such recording, and throws when Deezer can't be read", async () => {
  reply({ error: { type: "DataException", message: "no data", code: 800 } });
  expect(await deezerRecording("NL8RL2622115")).toBeNull();
  // A quota error also comes back as 200: it is an outage, never "not there".
  reply({ error: { type: "Exception", message: "Quota limit exceeded", code: 4 } });
  await expect(deezerRecording("NL8RL2622115")).rejects.toThrow();
  reply({}, 503);
  await expect(deezerRecording("NL8RL2622115")).rejects.toThrow("Deezer returned 503");
});
