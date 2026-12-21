import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ validate: vi.fn(), link: vi.fn() }));
vi.mock("@/lib/auth/validateSignedInArtistRequest", () => ({
  validateSignedInArtistRequest: m.validate,
}));
vi.mock("@/lib/stories/linkStoriesAmong", () => ({ linkStoriesAmong: m.link }));
const { postStoryCreditsHandler } = await import("@/lib/stories/postStoryCreditsHandler");

const ARTIST = "10000000-0000-4000-8000-000000000001";
const OTHER = "10000000-0000-4000-8000-000000000002";
const post = (body: unknown) =>
  postStoryCreditsHandler(
    new Request("https://api/x", { method: "POST", body: JSON.stringify(body) }),
    ARTIST,
  );

beforeEach(() => {
  m.validate.mockReset().mockResolvedValue({ artistId: ARTIST, userId: "u1" });
  m.link.mockReset().mockResolvedValue(2);
});

describe("postStoryCreditsHandler", () => {
  it("links stories among the artist and the others named, and says how many", async () => {
    const res = await post({ with: [OTHER] });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok", linked: 2 });
    expect(m.link).toHaveBeenCalledWith([ARTIST, OTHER]);
  });

  it("refuses a body without one to five artist IDs, or with anything else in it", async () => {
    for (const body of [
      {},
      { with: [] },
      { with: ["x"] },
      { with: [OTHER], track: "Song" },
      null,
    ]) {
      expect((await post(body)).status).toBe(400);
    }
    const six = [1, 2, 3, 4, 5, 6].map(n => `10000000-0000-4000-8000-00000000001${n}`);
    expect((await post({ with: six })).status).toBe(400);
    expect(m.link).not.toHaveBeenCalled();
  });

  it("passes on a sign-in failure and answers 500 when linking fails", async () => {
    m.validate.mockResolvedValueOnce(NextResponse.json({}, { status: 401 }));
    expect((await post({ with: [OTHER] })).status).toBe(401);
    m.link.mockRejectedValueOnce(new Error("db"));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect((await post({ with: [OTHER] })).status).toBe(500);
  });
});
