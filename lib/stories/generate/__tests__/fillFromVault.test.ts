import { describe, it, expect, vi } from "vitest";

const getLoreVaultSources = vi.hoisted(() => vi.fn());
vi.mock("@/lib/lore/getLoreVaultSources", () => ({ getLoreVaultSources }));
const { fillFromVault } = await import("@/lib/stories/generate/fillFromVault");

const cite = (index: number, url: string) => ({ index, url, title: "", text: "", image: null });

describe("fillFromVault", () => {
  it("fills saved text and image, keeps readable pages, drops unreadable social posts", async () => {
    getLoreVaultSources.mockResolvedValue([
      {
        url: "https://www.instagram.com/p/A/",
        extractedText: "Caption text",
        ogImage: "https://cdn/i.jpg",
        title: "Post",
      },
      { url: "https://npr.org/x", extractedText: " ", ogImage: null, title: "NPR" },
    ]);
    const out = await fillFromVault("a1", [
      cite(1, "https://www.instagram.com/p/A/"),
      cite(2, "https://www.instagram.com/p/B/"),
      cite(3, "https://npr.org/x"),
    ]);
    expect(out).toEqual([
      {
        index: 1,
        url: "https://www.instagram.com/p/A/",
        title: "Post",
        text: "Caption text",
        image: "https://cdn/i.jpg",
      },
      cite(3, "https://npr.org/x"),
    ]);
  });
});
