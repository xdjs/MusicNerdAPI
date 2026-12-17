import { beforeEach, expect, it, vi } from "vitest";

const find = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));
vi.mock("@/lib/artistPage/findPlatformPortrait", () => ({ findPlatformPortrait: find }));
const { getArtistPortrait } = await import("@/lib/artistPage/getArtistPortrait");
beforeEach(() => vi.clearAllMocks());

it("uses the artist's upload without asking a platform", async () => {
  expect(await getArtistPortrait({ customImage: " https://x/a.png ", spotify: "s" })).toBe(
    "https://x/a.png",
  );
  expect(await getArtistPortrait({ customImage: "", spotify: " ", deezer: null })).toBeNull();
  expect(find).not.toHaveBeenCalled();
});

it("returns the platform photo, or null when there is none or the lookup fails", async () => {
  find.mockResolvedValueOnce("https://i.scdn.co/image/a");
  expect(await getArtistPortrait({ spotify: "s", deezer: "1" })).toBe("https://i.scdn.co/image/a");
  expect(find).toHaveBeenCalledWith("s", "1");
  find.mockResolvedValueOnce(null);
  expect(await getArtistPortrait({ spotify: "s" })).toBeNull();
  find.mockRejectedValueOnce(new Error("down"));
  expect(await getArtistPortrait({ spotify: "s" })).toBeNull();
});
