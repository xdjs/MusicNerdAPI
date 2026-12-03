import { NextResponse } from "next/server";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { OwnershipChangedError } from "@/lib/research/OwnershipChangedError";

const mock = vi.hoisted(() => ({
  edit: vi.fn(),
  claim: vi.fn(),
  urls: vi.fn(),
  insert: vi.fn(),
  enrich: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock("@/lib/auth/validateArtistEditRequest", () => ({ validateArtistEditRequest: mock.edit }));
vi.mock("@/lib/ownership/getLoreClaimGeneration", () => ({ getLoreClaimGeneration: mock.claim }));
vi.mock("@/lib/vault/getVaultSourceUrlsByArtistId", () => ({
  getVaultSourceUrlsByArtistId: mock.urls,
}));
vi.mock("@/lib/vaultSources/insertEditorVaultSource", () => ({
  insertEditorVaultSource: mock.insert,
}));
vi.mock("@/lib/onboarding/enrichVaultSource", () => ({ enrichVaultSource: mock.enrich }));
vi.mock("@/lib/vaultSources/queueApprovedSourceRefresh", () => ({
  queueApprovedSourceRefresh: mock.refresh,
}));
const { postVaultSourceHandler } = await import("@/lib/vaultSources/postVaultSourceHandler");

const artistId = "aab92f80-f9e1-4299-aa33-7dd85c8de5d3";
const call = (body: unknown) =>
  postVaultSourceHandler(
    new Request("https://api.test/x", { method: "POST", body: JSON.stringify(body) }),
    artistId,
  );

beforeEach(() => {
  vi.clearAllMocks();
  mock.edit.mockResolvedValue({ artistId, userId: "u1" });
  mock.claim.mockResolvedValue("c1");
  mock.urls.mockResolvedValue([]);
  mock.insert.mockResolvedValue({ id: "s1", status: "pending" });
  mock.refresh.mockResolvedValue(undefined);
});

describe("postVaultSourceHandler", () => {
  it("saves the source under the claim read first and fills in its details", async () => {
    const res = await call({ url: "pitchfork.com/reviews/x" });
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json).toMatchObject({ status: "ok", source: { id: "s1", status: "pending" } });
    expect(json.warning).toBeUndefined();
    expect(mock.insert).toHaveBeenCalledWith(
      artistId,
      "https://pitchfork.com/reviews/x",
      "u1",
      "c1",
    );
    expect(mock.enrich).toHaveBeenCalledWith("s1", "https://pitchfork.com/reviews/x", {
      keepTitle: false,
    });
  });

  it("returns the refresh warning for an approved source", async () => {
    mock.refresh.mockResolvedValueOnce("Use Look again");
    const res = await call({ url: "https://example.com/a" });
    expect(res.status).toBe(201);
    expect((await res.json()).warning).toBe("Use Look again");
    expect(mock.refresh).toHaveBeenCalledWith(expect.objectContaining({ id: "s1" }), "c1", "u1");
  });

  it("is a 409 for a source the artist already has, by canonical URL", async () => {
    mock.urls.mockResolvedValueOnce(["https://example.com/a#top"]);
    const res = await call({ url: "https://example.com/a" });
    expect(res.status).toBe(409);
    expect(mock.insert).not.toHaveBeenCalled();
    mock.insert.mockResolvedValueOnce(undefined);
    expect((await call({ url: "https://example.com/b" })).status).toBe(409);
  });

  it("is a 400 for a URL that isn't a public web page", async () => {
    expect((await call({ url: "javascript:alert(1)" })).status).toBe(400);
    expect((await call({ url: "http://127.0.0.1/" })).status).toBe(400);
    expect(mock.insert).not.toHaveBeenCalled();
  });

  it("passes on the artist check's response", async () => {
    const denied = NextResponse.json({ status: "error", error: "Not signed in" }, { status: 401 });
    mock.edit.mockResolvedValueOnce(denied);
    expect(await call({ url: "https://example.com/a" })).toBe(denied);
  });

  it("is a 403 when the claim changed, and a 500 when the save fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    mock.insert.mockRejectedValueOnce(new OwnershipChangedError());
    expect((await call({ url: "https://example.com/a" })).status).toBe(403);
    mock.insert.mockRejectedValueOnce(new Error("pool"));
    const res = await call({ url: "https://example.com/a" });
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ status: "error", error: "Failed to add source" });
    error.mockRestore();
  });
});
