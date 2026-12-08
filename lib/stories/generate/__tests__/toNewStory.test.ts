import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({ copy: vi.fn(), preview: vi.fn(), link: vi.fn() }));
vi.mock("@/lib/stories/generate/copyStoryImage", () => ({ copyStoryImage: m.copy }));
vi.mock("@/lib/pages/fetchOgPreview", () => ({ fetchOgPreview: m.preview }));
vi.mock("@/lib/stories/generate/recommendationLink", () => ({ recommendationLink: m.link }));
const { toNewStory } = await import("@/lib/stories/generate/toNewStory");

const artist = { id: "a1", name: "Bio Ritmo", customImage: "profile-images/a1.png" } as never;
const page = (image: string | null) => ({
  index: 1,
  url: "https://fest.org/bio",
  title: "Fest",
  text: "t",
  image,
});
const draft = (kind: "artist" | "discovery") =>
  ({ kind, headline: "H", text: "T", citIndex: 1, recommendedArtist: null }) as const;

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  m.copy.mockImplementation(async (url: string) => `stored:${url}`);
});

describe("toNewStory", () => {
  it("uses the cited page's own image", async () => {
    const story = await toNewStory(draft("artist"), page("https://img/a.jpg"), artist);
    expect(story.imageUrl).toBe("stored:https://img/a.jpg");
    expect(m.preview).not.toHaveBeenCalled();
  });

  it("reads the page's photo when the vault and Exa had none", async () => {
    m.preview.mockResolvedValue({ imageUrl: "https://img/og.jpg", title: null });
    const story = await toNewStory(draft("discovery"), page(null), artist);
    expect(m.preview).toHaveBeenCalledWith("https://fest.org/bio");
    expect(story.imageUrl).toBe("stored:https://img/og.jpg");
  });

  it("checks the artist's own photo like any other, and gives discovery no fallback", async () => {
    m.preview.mockResolvedValue({ imageUrl: null, title: null });
    m.copy.mockResolvedValue(null); // e.g. a 1×1 placeholder
    expect((await toNewStory(draft("artist"), page(null), artist)).imageUrl).toBeNull();
    expect(m.copy).toHaveBeenCalledTimes(1);
    expect((await toNewStory(draft("discovery"), page(null), artist)).imageUrl).toBeNull();
    expect(m.copy).toHaveBeenCalledTimes(1);
  });
});
