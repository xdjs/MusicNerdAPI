import { expect, it } from "vitest";
import { storiesRequestResponse } from "@/lib/stories/storiesRequestResponse";

const ARTIST = "aab92f80-f9e1-4299-aa33-7dd85c8de5d3";
const request = new Request(`https://api.example/api/artist/${ARTIST}/stories/request?x=1`, {
  method: "POST",
});

it("adds the status URL while researching", async () => {
  const res = storiesRequestResponse(request, ARTIST, { state: "researching", jobId: "j1" }, 202);
  expect(res.status).toBe(202);
  expect(await res.json()).toEqual({
    status: "ok",
    artistId: ARTIST,
    state: "researching",
    jobId: "j1",
    statusUrl: `https://api.example/api/artist/${ARTIST}/stories/request`,
  });
  expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
  expect(res.headers.get("Cache-Control")).toBe("no-store");
});

it("gives a finished state no status URL", async () => {
  const res = storiesRequestResponse(request, ARTIST, { state: "none", jobId: "j1" });
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ status: "ok", artistId: ARTIST, state: "none", jobId: "j1" });
});

it("carries the song and album in the status URL", async () => {
  const res = storiesRequestResponse(request, ARTIST, { state: "researching", jobId: "j1" }, 202, {
    track: "Song & Dance",
    album: "The Record",
  });
  expect((await res.json()).statusUrl).toBe(
    `https://api.example/api/artist/${ARTIST}/stories/request?track=Song+%26+Dance&album=The+Record`,
  );
});
