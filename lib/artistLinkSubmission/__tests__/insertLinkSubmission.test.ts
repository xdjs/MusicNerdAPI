import { describe, it, expect, vi } from "vitest";
import type { ArtistRow } from "@/lib/artists/types";

const m = vi.hoisted(() => ({ values: vi.fn(), returning: vi.fn(async () => [{ id: "g1" }]) }));
vi.mock("@/lib/db/db", () => ({
  db: { insert: () => ({ values: (v: unknown) => (m.values(v), { returning: m.returning }) }) },
}));
const { insertLinkSubmission } = await import("@/lib/artistLinkSubmission/insertLinkSubmission");

describe("insertLinkSubmission", () => {
  it("files the link as an unreviewed UGC submission", async () => {
    const artist = { id: "a1", name: "Pete Rango" } as ArtistRow;
    const extracted = { siteName: "instagram", cardPlatformName: "Instagram", id: "p3t3rango" };
    expect(
      await insertLinkSubmission(artist, "u1", "https://instagram.com/p3t3rango", extracted),
    ).toEqual({
      id: "g1",
    });
    expect(m.values).toHaveBeenCalledWith({
      ugcUrl: "https://instagram.com/p3t3rango",
      origin: "submission",
      siteName: "instagram",
      siteUsername: "p3t3rango",
      artistId: "a1",
      name: "Pete Rango",
      userId: "u1",
      accepted: false,
    });
  });
});
