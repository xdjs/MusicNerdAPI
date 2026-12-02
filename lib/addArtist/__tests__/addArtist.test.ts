import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({ identity: vi.fn(), reciprocal: vi.fn(), inTx: vi.fn() }));
vi.mock("@/lib/db/db", () => ({
  db: { transaction: async (fn: (t: unknown) => unknown) => fn("tx") },
}));
vi.mock("@/lib/catalogIdentity/getArtistIdentity", () => ({ getArtistIdentity: m.identity }));
vi.mock("@/lib/catalogIdentity/findReciprocalArtistIdentity", () => ({
  findReciprocalArtistIdentity: m.reciprocal,
}));
vi.mock("@/lib/addArtist/addArtistInTransaction", () => ({ addArtistInTransaction: m.inTx }));
const { addArtist } = await import("@/lib/addArtist/addArtist");

const spotify = { platform: "spotify" as const, platformId: " s1 ", forceCreate: false };
const created = { result: "created", artistId: "a1", artistName: "Radiohead", message: "m" };
const deezer = { platform: "deezer", platformId: "399", source: "wikidata", wikidataId: "Q44190" };

beforeEach(() => {
  vi.clearAllMocks();
  m.identity.mockResolvedValue({ platform: "spotify", platformId: "s1 ", name: "Radiohead" });
  m.reciprocal.mockResolvedValue(deezer);
  m.inTx.mockResolvedValue({ body: created, createdAt: "t" });
});

describe("addArtist", () => {
  it("confirms the id, finds the other platform's id and adds in one transaction", async () => {
    expect(await addArtist("u1", spotify)).toEqual({
      body: created,
      created: { createdAt: "t", platformId: "s1" },
    });
    expect(m.reciprocal).toHaveBeenCalledWith({
      platform: "spotify",
      platformId: "s1",
      name: "Radiohead",
    });
    expect(m.inTx).toHaveBeenCalledWith("tx", {
      userId: "u1",
      platform: "spotify",
      platformId: "s1",
      artistName: "Radiohead",
      lcname: "radiohead",
      forceCreate: false,
      submittedIdentity: { platform: "spotify", platformId: "s1" },
      reciprocalIdentity: deezer,
    });
  });

  it("returns any other answer without a creation record", async () => {
    const exists = { result: "exists", artistId: "b", artistName: "Radiohead", message: "m" };
    m.inTx.mockResolvedValue({ body: exists, createdAt: null });
    expect(await addArtist("u1", spotify)).toEqual({ body: exists });
  });

  it("404s an id the platform doesn't know", async () => {
    m.identity.mockResolvedValue(null);
    expect(await addArtist("u1", spotify)).toEqual({
      status: 404,
      error: "Could not find artist on spotify",
    });
    expect(m.inTx).not.toHaveBeenCalled();
  });

  it("409s when a concurrent write won", async () => {
    m.inTx.mockResolvedValue(null);
    expect(await addArtist("u1", spotify)).toEqual({
      status: 409,
      error:
        "The artist could not be created because another record changed at the same time. Please try again.",
    });
  });
});
