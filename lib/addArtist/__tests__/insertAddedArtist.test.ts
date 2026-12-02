import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AddArtistContext } from "@/lib/addArtist/types";
import type { TransactionDb } from "@/lib/ownership/types";

const m = vi.hoisted(() => ({
  record: vi.fn(async () => {}),
  values: vi.fn(),
  returning: vi.fn(),
}));
vi.mock("@/lib/addArtist/recordReciprocalIdMapping", () => ({
  recordReciprocalIdMapping: m.record,
}));
const { insertAddedArtist } = await import("@/lib/addArtist/insertAddedArtist");

const tx = {
  insert: () => ({
    values: (v: unknown) => (
      m.values(v),
      { onConflictDoNothing: () => ({ returning: m.returning }) }
    ),
  }),
} as unknown as TransactionDb;
const ctx = {
  userId: "u1",
  platform: "spotify",
  platformId: "s1",
  artistName: "Radiohead",
  lcname: "radiohead",
  reciprocalIdentity: null,
} as AddArtistContext;
const row = { id: "a1", name: "Radiohead", createdAt: "2026-12-02 12:00:00" };

beforeEach(() => {
  vi.clearAllMocks();
  m.returning.mockResolvedValue([row]);
});

describe("insertAddedArtist", () => {
  it("inserts the artist with the submitted id", async () => {
    expect(await insertAddedArtist(tx, ctx)).toEqual(row);
    expect(m.values).toHaveBeenCalledWith({
      spotify: "s1",
      lcname: "radiohead",
      name: "Radiohead",
      addedBy: "u1",
    });
    expect(m.record).not.toHaveBeenCalled();
  });

  it("adds the verified Deezer id and records its provenance", async () => {
    const reciprocalIdentity = {
      platform: "deezer" as const,
      platformId: "399",
      source: "wikidata" as const,
      wikidataId: "Q44190",
    };
    await insertAddedArtist(tx, { ...ctx, reciprocalIdentity });
    expect(m.values).toHaveBeenCalledWith(
      expect.objectContaining({ spotify: "s1", deezer: "399" }),
    );
    expect(m.record).toHaveBeenCalledWith(tx, "a1", "399", reciprocalIdentity, "Radiohead");
  });

  it("returns null when another write took the id", async () => {
    m.returning.mockResolvedValue([]);
    expect(await insertAddedArtist(tx, ctx)).toBeNull();
  });
});
