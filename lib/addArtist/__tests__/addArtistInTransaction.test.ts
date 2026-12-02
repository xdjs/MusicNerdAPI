import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AddArtistContext } from "@/lib/addArtist/types";
import type { TransactionDb } from "@/lib/ownership/types";

const m = vi.hoisted(() => ({
  owned: vi.fn(),
  sameName: vi.fn(),
  insert: vi.fn(),
  queue: vi.fn(async () => {}),
  platformLock: vi.fn(async () => {}),
  nameLock: vi.fn(async () => {}),
}));
vi.mock("@/lib/addArtist/getAddArtistOwnershipResponse", () => ({
  getAddArtistOwnershipResponse: m.owned,
}));
vi.mock("@/lib/addArtist/findSameNameDuplicate", () => ({ findSameNameDuplicate: m.sameName }));
vi.mock("@/lib/addArtist/insertAddedArtist", () => ({ insertAddedArtist: m.insert }));
vi.mock("@/lib/addArtist/queueDirectoryDiscovery", () => ({ queueDirectoryDiscovery: m.queue }));
vi.mock("@/lib/artistLinks/acquirePlatformIdentityLock", () => ({
  acquirePlatformIdentityLock: m.platformLock,
}));
vi.mock("@/lib/artistLinks/acquireArtistNameLock", () => ({ acquireArtistNameLock: m.nameLock }));
const { addArtistInTransaction } = await import("@/lib/addArtist/addArtistInTransaction");

const tx = "tx" as unknown as TransactionDb;
const ctx = {
  userId: "u1",
  platform: "spotify",
  platformId: "s1",
  lcname: "radiohead",
  forceCreate: false,
  submittedIdentity: { platform: "spotify", platformId: "s1" },
  reciprocalIdentity: null,
} as AddArtistContext;
const exists = { result: "exists", artistId: "a0", artistName: "Radiohead", message: "m" };

beforeEach(() => {
  vi.clearAllMocks();
  m.owned.mockResolvedValue(null);
  m.sameName.mockResolvedValue(null);
  m.insert.mockResolvedValue({ id: "a1", name: "Radiohead", createdAt: "t" });
});

describe("addArtistInTransaction", () => {
  it("locks, inserts and queues directory research", async () => {
    expect(await addArtistInTransaction(tx, ctx)).toEqual({
      body: {
        result: "created",
        artistId: "a1",
        artistName: "Radiohead",
        message: "Success! You can now find this artist in our directory",
      },
      createdAt: "t",
    });
    expect(m.platformLock).toHaveBeenCalledWith(tx, "spotify", "s1");
    expect(m.nameLock).toHaveBeenCalledWith(tx, "radiohead");
    expect(m.queue).toHaveBeenCalledWith(tx, "a1", "u1");
  });

  it("answers with an owner or same-name candidates before inserting", async () => {
    m.owned.mockResolvedValueOnce(exists);
    expect(await addArtistInTransaction(tx, ctx)).toEqual({ body: exists, createdAt: null });
    const dup = { result: "possible_duplicate", candidates: [] };
    m.sameName.mockResolvedValueOnce(dup);
    expect(await addArtistInTransaction(tx, ctx)).toEqual({ body: dup, createdAt: null });
    expect(m.insert).not.toHaveBeenCalled();
  });

  it("skips the name lock and check when forced", async () => {
    await addArtistInTransaction(tx, { ...ctx, forceCreate: true });
    expect(m.nameLock).not.toHaveBeenCalled();
    expect(m.sameName).not.toHaveBeenCalled();
  });

  it("re-reads the owner after losing an insert race, or returns null", async () => {
    m.insert.mockResolvedValue(null);
    m.owned.mockResolvedValueOnce(null).mockResolvedValueOnce(exists);
    expect(await addArtistInTransaction(tx, ctx)).toEqual({ body: exists, createdAt: null });
    m.owned.mockResolvedValue(null);
    expect(await addArtistInTransaction(tx, ctx)).toBeNull();
    expect(m.queue).not.toHaveBeenCalled();
  });
});
