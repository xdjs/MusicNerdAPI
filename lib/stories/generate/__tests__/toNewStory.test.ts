import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({ copy: vi.fn(), preview: vi.fn(), find: vi.fn(), photo: vi.fn() }));
vi.mock("@/lib/stories/generate/copyStoryImage", () => ({ copyStoryImage: m.copy }));
vi.mock("@/lib/pages/fetchOgPreview", () => ({ fetchOgPreview: m.preview }));
vi.mock("@/lib/stories/generate/findArtistByName", () => ({ findArtistByName: m.find }));
vi.mock("@/lib/stories/generate/storyPhotoOf", () => ({ storyPhotoOf: m.photo }));
const { toNewStory } = await import("@/lib/stories/generate/toNewStory");

const artist = { id: "a1", name: "Bio Ritmo" } as never;
const page = (image: string | null) => ({
  index: 1,
  url: "https://fest.org/bio",
  title: "Fest",
  text: "t",
  image,
});
const draft = (kind: "artist" | "discovery" | "track", recommendedArtist: string | null = null) =>
  ({ kind, headline: "H", text: "T", citIndex: 1, recommendedArtist }) as const;
const pick = { id: "p1", customImage: null, spotify: "sp1" };

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  m.copy.mockImplementation(async (url: string) => `stored:${url}`);
  m.preview.mockResolvedValue({ imageUrl: null, title: null });
  m.find.mockResolvedValue(null);
});

describe("toNewStory", () => {
  it("uses the cited page's own image", async () => {
    const story = await toNewStory(draft("artist"), page("https://img/a.jpg"), artist, "own.jpg");
    expect(story?.imageUrl).toBe("stored:https://img/a.jpg");
    expect(m.preview).not.toHaveBeenCalled();
  });

  it("reads the page's photo when the vault and Exa had none", async () => {
    m.preview.mockResolvedValue({ imageUrl: "https://img/og.jpg", title: null });
    const story = await toNewStory(draft("discovery"), page(null), artist, "own.jpg");
    expect(m.preview).toHaveBeenCalledWith("https://fest.org/bio");
    expect(story?.imageUrl).toBe("stored:https://img/og.jpg");
  });

  it("falls back to the artist's photo for an artist story (e.g. the page's image is a logo)", async () => {
    m.copy.mockResolvedValue(null);
    const story = await toNewStory(draft("artist"), page("https://x/logo.png"), artist, "own.jpg");
    expect(story?.imageUrl).toBe("own.jpg");
  });

  it("falls back to the pick's photo for a discovery story, never the artist's", async () => {
    m.find.mockResolvedValue(pick);
    m.photo.mockResolvedValue("stored:pick.jpg");
    const story = await toNewStory(draft("discovery", "Cortijo"), page(null), artist, "own.jpg");
    expect(m.photo).toHaveBeenCalledWith(pick, "a1");
    expect(story).toMatchObject({
      imageUrl: "stored:pick.jpg",
      ctaUrl: expect.stringContaining("/artist/p1"),
    });
  });

  it("is null when no photo is found: every story shows one", async () => {
    expect(await toNewStory(draft("artist"), page(null), artist, null)).toBeNull();
    expect(
      await toNewStory(draft("discovery", "Nobody"), page(null), artist, "own.jpg"),
    ).toBeNull();
  });

  it("keeps a song's story with no photo, since the player shows the album's cover", async () => {
    const story = await toNewStory(draft("track"), page(null), artist, null);
    expect(story).toMatchObject({ kind: "track", headline: "H", imageUrl: null });
    // It still prefers the page's photo, then the artist's, when there is one.
    expect((await toNewStory(draft("track"), page(null), artist, "own.jpg"))?.imageUrl).toBe(
      "own.jpg",
    );
    // An artist's story with none is still not saved.
    expect(await toNewStory(draft("artist"), page(null), artist, null)).toBeNull();
  });
});
