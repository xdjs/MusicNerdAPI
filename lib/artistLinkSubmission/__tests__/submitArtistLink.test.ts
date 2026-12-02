import { describe, it, expect, vi, beforeEach } from "vitest";
import { ArtistLinkConflictError } from "@/lib/artistLinks/ArtistLinkConflictError";
import type { ArtistRow } from "@/lib/artists/types";

const m = vi.hoisted(() => ({ platformLink: vi.fn(), suggest: vi.fn() }));
vi.mock("@/lib/artistLinkSubmission/submitPlatformLink", () => ({
  submitPlatformLink: m.platformLink,
}));
vi.mock("@/lib/artistLinkSubmission/suggestArtistDestination", () => ({
  suggestArtistDestination: m.suggest,
}));
const { submitArtistLink } = await import("@/lib/artistLinkSubmission/submitArtistLink");

const artist = { id: "a1", name: "Pete Rango" } as ArtistRow;
const url = "https://www.instagram.com/p3t3rango/";
const apple = "https://music.apple.com/us/artist/pete-rango/123";
const saved = { approved: false, siteName: "instagram", platformName: "Instagram", message: "m" };

beforeEach(() => {
  vi.clearAllMocks();
  m.platformLink.mockResolvedValue(saved);
});

describe("submitArtistLink", () => {
  it("files a platform profile link", async () => {
    expect(await submitArtistLink(artist, "u1", url)).toEqual(saved);
    expect(m.platformLink).toHaveBeenCalledWith(artist, "u1", url);
  });

  it("refuses a song or album", async () => {
    expect(await submitArtistLink(artist, "u1", "https://music.apple.com/us/album/x/123")).toEqual({
      status: 400,
      error: "Add an artist profile link, not a song or album.",
    });
    expect(m.platformLink).not.toHaveBeenCalled();
  });

  it("files an Apple Music artist page in Lore", async () => {
    m.suggest.mockResolvedValue({ platform: "applemusic", label: "Apple Music" });
    expect(await submitArtistLink(artist, "u1", apple)).toEqual({
      approved: false,
      siteName: "applemusic",
      platformName: "Apple Music",
      message: "Thanks for adding, the artist or an admin can review this link in Lore",
    });
    expect(m.suggest).toHaveBeenCalledWith("a1", "u1", apple);
    expect(m.platformLink).not.toHaveBeenCalled();
  });

  it("returns a link conflict as a 409 and rethrows anything else", async () => {
    m.suggest.mockRejectedValueOnce(new ArtistLinkConflictError("already"));
    expect(await submitArtistLink(artist, "u1", apple)).toEqual({ status: 409, error: "already" });
    m.platformLink.mockRejectedValueOnce(new ArtistLinkConflictError("taken"));
    expect(await submitArtistLink(artist, "u1", url)).toEqual({ status: 409, error: "taken" });
    m.platformLink.mockRejectedValueOnce(new Error("db down"));
    await expect(submitArtistLink(artist, "u1", url)).rejects.toThrow("db down");
  });
});
