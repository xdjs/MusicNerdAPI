import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextResponse } from "next/server";

const m = vi.hoisted(() => ({
  validate: vi.fn(),
  claim: vi.fn(),
  read: vi.fn(),
  queue: vi.fn(),
  operation: vi.fn(),
  artist: vi.fn(),
}));
vi.mock("@/lib/artists/getArtistById", () => ({ getArtistById: m.artist }));
vi.mock("@/lib/auth/validateArtistEditRequest", () => ({ validateArtistEditRequest: m.validate }));
vi.mock("@/lib/ownership/findApprovedClaim", () => ({ findApprovedClaim: m.claim }));
vi.mock("@/lib/db/db", () => ({ db: {} }));
vi.mock("@/lib/ownership/withArtistOperation", () => ({ withArtistOperation: m.operation }));
vi.mock("@/lib/research/editorSourceSearch/readEditorSourceSearch", () => ({
  readEditorSourceSearch: m.read,
}));
vi.mock("@/lib/research/editorSourceSearch/queueEditorSourceSearch", () => ({
  queueEditorSourceSearch: m.queue,
}));
const { postEditorSourceSearchHandler } =
  await import("@/lib/research/editorSourceSearch/postEditorSourceSearchHandler");

const ARTIST = "50f23458-df64-4381-8042-7333e8b64531";
const RID = "0f8fad5b-d9cb-469f-a165-70867728950e";
const JOB = "7c9e6679-7425-40de-944b-e07fc1f90ae7";
const req = (body: unknown) =>
  new Request("https://api/x", { method: "POST", body: JSON.stringify(body) });
const body = async (res: Response) => ({ code: res.status, json: await res.json() });
const found = (over = {}) => ({
  jobId: JOB,
  artistId: ARTIST,
  requesterId: "u1",
  phase: "running",
  count: 2,
  ...over,
});

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  m.validate.mockResolvedValue({ artistId: ARTIST, userId: "u1" });
  m.claim.mockResolvedValue({ id: "c1" });
  m.read.mockResolvedValue(null);
  m.queue.mockResolvedValue({ kind: "queued", jobId: JOB });
  m.operation.mockImplementation(async (_a, _o, fn) => fn());
  m.artist.mockResolvedValue({ id: ARTIST });
});

describe("postEditorSourceSearchHandler", () => {
  it("returns the validation error without queueing", async () => {
    const forbidden = NextResponse.json({ status: "error" }, { status: 403 });
    m.validate.mockResolvedValueOnce(forbidden);
    expect(await postEditorSourceSearchHandler(req({ requestId: RID }), "x")).toBe(forbidden);
    expect(m.queue).not.toHaveBeenCalled();
  });

  it.each([[{}], [{ requestId: "nope" }], [{ requestId: RID, extra: 1 }]])(
    "rejects body %j with 400",
    async payload => {
      const res = await postEditorSourceSearchHandler(req(payload), ARTIST);
      expect(res.status).toBe(400);
      expect(m.queue).not.toHaveBeenCalled();
    },
  );

  it("returns 404 for an artist that doesn't exist, without queueing", async () => {
    m.artist.mockResolvedValueOnce(undefined);
    const res = await postEditorSourceSearchHandler(req({ requestId: RID }), ARTIST);
    expect(await body(res)).toEqual({
      code: 404,
      json: { status: "error", error: "Artist not found" },
    });
    expect(m.queue).not.toHaveBeenCalled();
  });

  it("queues a new search as the caller under the artist's claim", async () => {
    const res = await postEditorSourceSearchHandler(req({ requestId: RID }), ARTIST);
    expect(await body(res)).toEqual({
      code: 200,
      json: { status: "ok", jobId: JOB, requestId: RID, phase: "pending", count: 0 },
    });
    expect(m.operation.mock.calls[0].slice(0, 2)).toEqual([
      ARTIST,
      { userId: "u1", expectedClaimId: "c1", trigger: "editor_search" },
    ]);
    expect(m.queue).toHaveBeenCalledWith(ARTIST, { claimId: "c1", requestId: RID, userId: "u1" });
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
  });

  it("returns the same job for a retried requestId without queueing", async () => {
    m.read.mockResolvedValueOnce(found());
    const res = await postEditorSourceSearchHandler(req({ requestId: RID }), ARTIST);
    expect(await body(res)).toEqual({
      code: 200,
      json: { status: "ok", jobId: JOB, requestId: RID, phase: "running", count: 2 },
    });
    expect(m.queue).not.toHaveBeenCalled();
  });

  it.each([[{ requesterId: "u2" }], [{ artistId: "other" }]])(
    "hides another caller's or artist's request (%j) as 404",
    async over => {
      m.read.mockResolvedValueOnce(found(over));
      const res = await postEditorSourceSearchHandler(req({ requestId: RID }), ARTIST);
      expect(res.status).toBe(404);
      expect(m.queue).not.toHaveBeenCalled();
    },
  );

  it("answers 409 while another search is live", async () => {
    m.queue.mockResolvedValueOnce({ kind: "busy" });
    expect((await postEditorSourceSearchHandler(req({ requestId: RID }), ARTIST)).status).toBe(409);
  });

  it("returns the job a concurrent retry of the same requestId just queued", async () => {
    m.queue.mockResolvedValueOnce({ kind: "busy" });
    m.read.mockResolvedValueOnce(null).mockResolvedValueOnce(found({ phase: "pending", count: 0 }));
    const res = await postEditorSourceSearchHandler(req({ requestId: RID }), ARTIST);
    expect((await body(res)).json.jobId).toBe(JOB);
  });

  it("answers 429 with Retry-After during the cooldown", async () => {
    m.queue.mockResolvedValueOnce({ kind: "cooldown", retryAfterS: 720 });
    const res = await postEditorSourceSearchHandler(req({ requestId: RID }), ARTIST);
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("720");
    expect((await res.json()).error).toBe(
      "Sources were searched recently. Try again in 12 minutes.",
    );
  });

  it("answers 500 when queueing throws", async () => {
    m.queue.mockRejectedValueOnce(new Error("db down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await postEditorSourceSearchHandler(req({ requestId: RID }), ARTIST)).status).toBe(500);
  });
});
