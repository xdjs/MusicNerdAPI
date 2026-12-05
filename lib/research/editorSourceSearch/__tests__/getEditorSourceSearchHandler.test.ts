import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextResponse } from "next/server";

const m = vi.hoisted(() => ({ validate: vi.fn(), read: vi.fn() }));
vi.mock("@/lib/auth/validateArtistEditRequest", () => ({ validateArtistEditRequest: m.validate }));
vi.mock("@/lib/research/editorSourceSearch/readEditorSourceSearch", () => ({
  readEditorSourceSearch: m.read,
}));
const { getEditorSourceSearchHandler } =
  await import("@/lib/research/editorSourceSearch/getEditorSourceSearchHandler");

const ARTIST = "50f23458-df64-4381-8042-7333e8b64531";
const RID = "0f8fad5b-d9cb-469f-a165-70867728950e";
const JOB = "7c9e6679-7425-40de-944b-e07fc1f90ae7";
const req = (requestId?: string) =>
  new Request(`https://api/x${requestId === undefined ? "" : `?requestId=${requestId}`}`);

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  m.validate.mockResolvedValue({ artistId: ARTIST, userId: "u1" });
  m.read.mockResolvedValue({
    jobId: JOB,
    artistId: ARTIST,
    requesterId: "u1",
    phase: "done",
    count: 3,
  });
});

describe("getEditorSourceSearchHandler", () => {
  it("returns the validation error without reading", async () => {
    const unauthorized = NextResponse.json({ status: "error" }, { status: 401 });
    m.validate.mockResolvedValueOnce(unauthorized);
    expect(await getEditorSourceSearchHandler(req(RID), "x")).toBe(unauthorized);
    expect(m.read).not.toHaveBeenCalled();
  });

  it.each([[undefined], ["nope"]])("rejects requestId %j with 400", async requestId => {
    expect((await getEditorSourceSearchHandler(req(requestId), ARTIST)).status).toBe(400);
    expect(m.read).not.toHaveBeenCalled();
  });

  it("returns the caller's search state with CORS", async () => {
    const res = await getEditorSourceSearchHandler(req(RID), ARTIST);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      status: "ok",
      jobId: JOB,
      requestId: RID,
      phase: "done",
      count: 3,
    });
    expect(m.read).toHaveBeenCalledWith(RID);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
  });

  it.each([[null], [{ requesterId: "u2" }], [{ artistId: "other" }]])(
    "answers 404 for a missing or foreign request (%j)",
    async over => {
      m.read.mockResolvedValueOnce(
        over && {
          jobId: JOB,
          artistId: ARTIST,
          requesterId: "u1",
          phase: "done",
          count: 3,
          ...over,
        },
      );
      expect((await getEditorSourceSearchHandler(req(RID), ARTIST)).status).toBe(404);
    },
  );
});
