import { describe, it, expect, vi } from "vitest";
import { findSameNameDuplicate } from "@/lib/addArtist/findSameNameDuplicate";
import type { AddArtistContext } from "@/lib/addArtist/types";
import type { TransactionDb } from "@/lib/ownership/types";

const ctx = {
  platform: "deezer",
  platformId: "368",
  artistName: "Sting",
  lcname: "sting",
} as AddArtistContext;
const txWith = (rows: unknown[]) =>
  ({ query: { artists: { findMany: vi.fn(async () => rows) } } }) as unknown as TransactionDb;

describe("findSameNameDuplicate", () => {
  it("offers the same-name artists as possible duplicates", async () => {
    const row = { id: "a1", name: "Sting", spotify: "s1", deezer: null, customImage: null };
    expect(await findSameNameDuplicate(txWith([row]), ctx)).toEqual({
      result: "possible_duplicate",
      candidates: [{ id: "a1", name: "Sting", spotify: "s1", deezer: null }],
      artistName: "Sting",
      platform: "deezer",
      platformId: "368",
      message:
        "We found an artist with the same name. Choose the existing artist or confirm this is a different artist.",
    });
  });

  it("returns null when no artist has the name", async () => {
    expect(await findSameNameDuplicate(txWith([]), ctx)).toBeNull();
  });
});
