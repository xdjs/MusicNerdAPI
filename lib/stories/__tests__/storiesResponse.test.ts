import { beforeEach, expect, it, vi } from "vitest";

const read = vi.hoisted(() => vi.fn());
vi.mock("@/lib/stories/readArtistStories", () => ({ readArtistStories: read }));
const { storiesResponse } = await import("@/lib/stories/storiesResponse");

const ARTIST = "aab92f80-f9e1-4299-aa33-7dd85c8de5d3";
const TARGET = { track: "Bilongo", album: "Puerta del Sur" };
const VIEW = { generating: true, stories: { track: [], album: [], artist: [] } };
beforeEach(() => read.mockReset().mockResolvedValue(VIEW));

it("returns 202 with the saved stories and the job when research runs", async () => {
  const res = await storiesResponse(ARTIST, TARGET, { jobId: "j1", alreadyRunning: false });
  expect(res.status).toBe(202);
  expect(await res.json()).toEqual({
    status: "ok",
    artistId: ARTIST,
    ...VIEW,
    jobId: "j1",
    alreadyRunning: false,
  });
  expect(read).toHaveBeenCalledWith(ARTIST, TARGET, "grouped");
  expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
  expect(res.headers.get("Cache-Control")).toBe("no-store");
});

it("returns 200 with the saved stories when no research starts", async () => {
  read.mockResolvedValueOnce({ ...VIEW, generating: false });
  const res = await storiesResponse(ARTIST, TARGET);
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ status: "ok", artistId: ARTIST, ...VIEW, generating: false });
});
