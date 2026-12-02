import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AddArtistContext } from "@/lib/addArtist/types";
import type { TransactionDb } from "@/lib/ownership/types";

const m = vi.hoisted(() => ({ owner: vi.fn(), response: vi.fn() }));
vi.mock("@/lib/addArtist/resolvePlatformIdOwner", () => ({ resolvePlatformIdOwner: m.owner }));
vi.mock("@/lib/addArtist/getIdentityOwnershipResponse", () => ({
  getIdentityOwnershipResponse: m.response,
}));
const { getAddArtistOwnershipResponse } =
  await import("@/lib/addArtist/getAddArtistOwnershipResponse");

const tx = "tx" as unknown as TransactionDb;
const submittedIdentity = { platform: "deezer" as const, platformId: "368" };
const ctx = {
  platform: "deezer",
  platformId: "368",
  artistName: "Sting",
  forceCreate: false,
  submittedIdentity,
  reciprocalIdentity: null,
} as AddArtistContext;

beforeEach(() => {
  vi.clearAllMocks();
  m.owner.mockResolvedValue({ status: "none" });
});

describe("getAddArtistOwnershipResponse", () => {
  it("checks the submitted id only when there is no reciprocal id", async () => {
    m.response.mockReturnValue(null);
    expect(await getAddArtistOwnershipResponse(tx, ctx)).toBeNull();
    expect(m.owner).toHaveBeenCalledTimes(1);
    expect(m.owner).toHaveBeenCalledWith(tx, "deezer", "368");
    expect(m.response).toHaveBeenCalledWith({
      submittedIdentity,
      submittedOwnership: { status: "none" },
      reciprocalIdentity: null,
      reciprocalOwnership: { status: "none" },
      forceCreate: false,
    });
  });

  it("checks both ids and names a possible duplicate after the platform artist", async () => {
    const reciprocalIdentity = {
      platform: "spotify" as const,
      platformId: "s1",
      source: "wikidata" as const,
      wikidataId: "Q483203",
    };
    m.response.mockReturnValue({ result: "possible_duplicate", candidates: [] });
    expect(await getAddArtistOwnershipResponse(tx, { ...ctx, reciprocalIdentity })).toEqual({
      result: "possible_duplicate",
      candidates: [],
      artistName: "Sting",
    });
    expect(m.owner).toHaveBeenCalledWith(tx, "spotify", "s1");
  });
});
