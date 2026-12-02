import { describe, it, expect, vi, beforeEach } from "vitest";
import type { ArtistRow } from "@/lib/artists/types";

const m = vi.hoisted(() => ({
  extract: vi.fn(),
  user: vi.fn(),
  findFirst: vi.fn(),
  insert: vi.fn(),
  approve: vi.fn(async () => {}),
  ping: vi.fn(async () => {}),
  notify: vi.fn(async () => {}),
}));
vi.mock("@/lib/db/db", () => ({
  db: {
    query: { ugcresearch: { findFirst: m.findFirst } },
    transaction: async (fn: (tx: unknown) => unknown) => fn("tx"),
  },
}));
vi.mock("@/lib/artists/extractArtistId", () => ({ extractArtistId: m.extract }));
vi.mock("@/lib/users/getUserById", () => ({ getUserById: m.user }));
vi.mock("@/lib/artistLinkSubmission/insertLinkSubmission", () => ({
  insertLinkSubmission: m.insert,
}));
vi.mock("@/lib/artistLinkReview/approveUGC", () => ({ approveUGC: m.approve }));
vi.mock("@/lib/ugc/maybePingDiscordForPendingUGC", () => ({
  maybePingDiscordForPendingUGC: m.ping,
}));
vi.mock("@/lib/directEditLink/notifyDiscordOfArtistLinkAdded", () => ({
  notifyDiscordOfArtistLinkAdded: m.notify,
}));
const { submitPlatformLink } = await import("@/lib/artistLinkSubmission/submitPlatformLink");

const artist = { id: "a1", name: "Pete Rango", instagram: null } as unknown as ArtistRow;
const url = "https://www.instagram.com/p3t3rango/";
const extracted = { siteName: "instagram", cardPlatformName: "Instagram", id: "p3t3rango" };

beforeEach(() => {
  vi.clearAllMocks();
  m.extract.mockResolvedValue(extracted);
  m.user.mockResolvedValue({ id: "u1", isAdmin: false, isWhiteListed: false });
  m.findFirst.mockResolvedValue(undefined);
  m.insert.mockResolvedValue({ id: "g1", createdAt: "t" });
});

describe("submitPlatformLink", () => {
  it("files a contributor's link for review and pings the reviewers", async () => {
    expect(await submitPlatformLink(artist, "u1", url)).toEqual({
      approved: false,
      siteName: "instagram",
      platformName: "Instagram",
      message: "Thanks for adding, we'll review this addition before posting",
    });
    expect(m.ping).toHaveBeenCalled();
    expect(m.approve).not.toHaveBeenCalled();
    expect(m.notify).toHaveBeenCalledWith({
      user: { id: "u1", isAdmin: false, isWhiteListed: false },
      artistName: "Pete Rango",
      platformName: "Instagram",
      platformId: "p3t3rango",
      submittedUrl: url,
      createdAt: "t",
    });
  });

  it.each([{ isAdmin: true }, { isWhiteListed: true }])("approves at once for %o", async role => {
    m.user.mockResolvedValue({ id: "u1", isAdmin: false, isWhiteListed: false, ...role });
    expect((await submitPlatformLink(artist, "u1", url)) as { approved: boolean }).toMatchObject({
      approved: true,
    });
    expect(m.approve).toHaveBeenCalledWith("g1", "a1", "instagram", "p3t3rango", "tx");
    expect(m.ping).not.toHaveBeenCalled();
  });

  it("refuses an unsupported link and one on the profile, but takes back a removed one", async () => {
    m.extract.mockResolvedValueOnce(null);
    expect(await submitPlatformLink(artist, "u1", url)).toMatchObject({ status: 400 });
    m.findFirst.mockResolvedValue({ id: "g0" });
    expect(
      await submitPlatformLink({ ...artist, instagram: "p3t3rango" } as ArtistRow, "u1", url),
    ).toEqual({ status: 409, error: "This artist data has already been added" });
    expect(m.insert).not.toHaveBeenCalled();
    expect(await submitPlatformLink(artist, "u1", url)).toHaveProperty("approved", false);
  });
});
