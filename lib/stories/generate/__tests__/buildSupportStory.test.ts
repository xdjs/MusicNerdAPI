import { describe, it, expect, vi } from "vitest";

const getArtistLinks = vi.hoisted(() => vi.fn());
const getProfileLinks = vi.hoisted(() => vi.fn());
vi.mock("@/lib/artists/getArtistLinks", () => ({ getArtistLinks }));
vi.mock("@/lib/links/getProfileLinks", () => ({ getProfileLinks }));
const { buildSupportStory } = await import("@/lib/stories/generate/buildSupportStory");

const artist = { id: "a1", name: "Bio Ritmo" } as never;

describe("buildSupportStory", () => {
  it("builds the story from the first support link", async () => {
    getProfileLinks.mockReturnValue([
      { siteName: "bandcamp", href: "https://bio.bandcamp.com", label: "Bandcamp" },
    ]);
    expect(await buildSupportStory(artist, "stored:a.jpg")).toMatchObject({
      kind: "support",
      headline: "Support Bio Ritmo directly",
      ctaLabel: "Buy on Bandcamp",
      ctaUrl: "https://bio.bandcamp.com",
      imageUrl: "stored:a.jpg",
    });
    expect(getProfileLinks.mock.calls[0][2]).toBe("support");
  });

  it("is null with no support link", async () => {
    getProfileLinks.mockReturnValue([]);
    expect(await buildSupportStory(artist, "stored:a.jpg")).toBeNull();
  });

  it("is null with no photo: every story shows one", async () => {
    getProfileLinks.mockReturnValue([
      { siteName: "bandcamp", href: "https://bio.bandcamp.com", label: "Bandcamp" },
    ]);
    expect(await buildSupportStory(artist, null)).toBeNull();
  });
});
