import { NextResponse } from "next/server";
import { describe, it, expect, vi, beforeEach } from "vitest";

const mock = vi.hoisted(() => ({ validate: vi.fn(), set: vi.fn(), sync: vi.fn() }));
vi.mock("@/lib/vaultSources/validateSourcePublicationRequest", () => ({
  validateSourcePublicationRequest: mock.validate,
}));
vi.mock("@/lib/vaultSources/setSourcePublication", () => ({ setSourcePublication: mock.set }));
vi.mock("@/lib/vaultSources/queueSourceUnitSync", () => ({ queueSourceUnitSync: mock.sync }));
const { patchSourcePublicationHandler } =
  await import("@/lib/vaultSources/patchSourcePublicationHandler");

const revision = "2026-10-28T18:02:11.512Z";
const call = (body: unknown) =>
  patchSourcePublicationHandler(
    new Request("https://api.test/x", { method: "PATCH", body: JSON.stringify(body) }),
    "a1",
    "s1",
  );

beforeEach(() => {
  vi.clearAllMocks();
  mock.validate.mockResolvedValue({ userId: "admin1", artistId: "a1", sourceId: "s1" });
  mock.set.mockResolvedValue({ changed: true, publication: "private", updatedAt: "t2" });
});

describe("patchSourcePublicationHandler", () => {
  it("saves the decision, then syncs the text index", async () => {
    const res = await call({ publication: "private", expectedUpdatedAt: revision });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok", publication: "private", updatedAt: "t2" });
    expect(mock.set).toHaveBeenCalledWith({
      artistId: "a1",
      sourceId: "s1",
      userId: "admin1",
      publication: "private",
      expectedUpdatedAt: revision,
    });
    expect(mock.sync).toHaveBeenCalledWith("a1");
  });

  it("doesn't sync when nothing changed", async () => {
    mock.set.mockResolvedValueOnce({ changed: false, publication: "private", updatedAt: revision });
    expect((await call({ publication: "private", expectedUpdatedAt: revision })).status).toBe(200);
    expect(mock.sync).not.toHaveBeenCalled();
  });

  it("returns the request check's response", async () => {
    const forbidden = NextResponse.json({ status: "error", error: "Forbidden" }, { status: 403 });
    mock.validate.mockResolvedValueOnce(forbidden);
    expect(await call({ publication: "private", expectedUpdatedAt: revision })).toBe(forbidden);
    expect(mock.set).not.toHaveBeenCalled();
  });

  it("is a 400 for a bad body", async () => {
    expect((await call({ publication: "everyone" })).status).toBe(400);
    expect(mock.set).not.toHaveBeenCalled();
  });

  it("is a 409 when the source changed or isn't approved", async () => {
    mock.set.mockResolvedValueOnce(null);
    const res = await call({ publication: "public", expectedUpdatedAt: revision });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({
      status: "error",
      error: "Source changed or is not approved. Reload and try again.",
    });
    expect(mock.sync).not.toHaveBeenCalled();
  });

  it("is a 500 when the save fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mock.set.mockRejectedValueOnce(new Error("boom"));
    const res = await call({ publication: "public", expectedUpdatedAt: revision });
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ status: "error", error: "Failed to update publication" });
  });
});
