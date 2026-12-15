import { NextResponse } from "next/server";
import { beforeEach, expect, it, vi } from "vitest";
import { GET as readArtist, POST, OPTIONS } from "@/app/api/artist/[id]/stories/reviews/route";
import { profile, row, versionId } from "./fixture";
const { auth, read, record } = vi.hoisted(() => ({
  auth: vi.fn(),
  read: vi.fn(),
  record: vi.fn(),
}));
vi.mock("../authenticateReviewer", () => ({ authenticateReviewer: auth }));
vi.mock("../recordFactReview", () => ({ recordFactReview: record }));
vi.mock("../readFactReviews", () => ({ readFactReviews: read }));
const url = "https://music.example/api/artist/" + row.artistId + "/stories/reviews";
const ctx = { params: Promise.resolve({ id: row.artistId }) };
const GET = (request: Request) => readArtist(request, ctx);
const req = { artistId: row.artistId, versionId, eventCount: 1, action: "confirm" };
const post = () =>
  POST(
    new Request(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ versionId, eventCount: 1, action: "confirm" }),
    }),
    ctx,
  );
beforeEach(() => {
  auth.mockReset();
  read.mockReset();
  record.mockReset();
});
it("authenticates GET and POST, sets private responses and never uses the body to identify a caller", async () => {
  expect(OPTIONS().status).toBe(204);
  auth.mockResolvedValue(NextResponse.json({ status: "error" }, { status: 401 }));
  for (const res of [await GET(new Request(url)), await post()]) {
    expect(res.status).toBe(401);
    expect(res.headers.get("cache-control")).toContain("no-store");
  }
  expect(record).not.toHaveBeenCalled();
  expect(read).not.toHaveBeenCalled();
  auth.mockResolvedValue({ userId: profile });
  read.mockResolvedValue({ reviews: [], nextBefore: null });
  const out = await GET(new Request(url));
  expect(read).toHaveBeenCalledWith(profile, { artistId: row.artistId, view: "all", limit: 20 });
  expect(out.headers.get("cache-control")).toContain("private");
  expect(await out.json()).toEqual({ status: "ok", reviews: [], nextBefore: null });
  record.mockResolvedValue({ id: row.id, versionId, eventCount: 2 });
  expect(await (await post()).json()).toEqual({
    status: "ok",
    id: row.id,
    versionId,
    eventCount: 2,
  });
  expect(record).toHaveBeenCalledWith(profile, req);
});
it("returns stable errors without leaking source text or correction content", async () => {
  auth.mockResolvedValue({ userId: profile });
  for (const status of [403, 404, 409]) {
    record.mockResolvedValue(status);
    expect((await post()).status).toBe(status);
  }
  read.mockRejectedValue(new Error("secret"));
  const res = await GET(new Request(url));
  expect(res.status).toBe(503);
  expect(await res.text()).not.toContain("secret");
});

it("rejects a client-supplied artist or an invalid path before reading or deciding", async () => {
  auth.mockResolvedValue({ userId: profile });
  expect(
    (await readArtist(new Request(url), { params: Promise.resolve({ id: "broken" }) })).status,
  ).toBe(400);
  expect((await GET(new Request(url + "?artistId=" + row.artistId))).status).toBe(400);
  const write = new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(req),
  });
  expect((await POST(write, ctx)).status).toBe(400);
  expect(record).not.toHaveBeenCalled();
  expect(read).not.toHaveBeenCalled();
});
