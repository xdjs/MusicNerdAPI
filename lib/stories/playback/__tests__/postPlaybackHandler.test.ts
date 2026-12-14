import { expect, it, vi } from "vitest";
import { OPTIONS, POST } from "@/app/api/stories/playback/route";
const readPlayback = vi.hoisted(() => vi.fn());
vi.mock("../readPlayback", () => ({ readPlayback }));

const request = (body: unknown) =>
  new Request("https://api.example/api/stories/playback", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });
it("serves a public read with no implicit research or client cache", async () => {
  expect(OPTIONS().headers.get("access-control-allow-methods")).toContain("POST");
  const invalid = await POST(request({}));
  expect(invalid.status).toBe(400);
  expect(readPlayback).not.toHaveBeenCalled();
  const response = {
    match: "unresolved",
    artistIds: [],
    recordingId: null,
    format: "standard",
    coverage: [],
    stories: [],
  };
  readPlayback.mockResolvedValueOnce(response);
  const res = await POST(request({ track: { provider: "apple", id: "3" } }));
  expect(res.headers.get("cache-control")).toContain("no-store");
  expect(res.headers.get("access-control-allow-origin")).toBe("*");
  expect(await res.json()).toEqual({ status: "ok", ...response });
});
it("keeps a failed read distinct from zero inventory and hides storage errors", async () => {
  readPlayback.mockRejectedValueOnce(new Error("private storage failure"));
  const res = await POST(request({ track: { provider: "apple", id: "3" } }));
  expect(res.status).toBe(503);
  expect(await res.json()).toEqual({ status: "error", error: "Playback stories unavailable" });
});
