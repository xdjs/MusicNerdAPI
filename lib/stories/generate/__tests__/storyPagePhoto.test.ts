import { it, expect, vi } from "vitest";
import { storyPagePhoto } from "../storyPagePhoto";
const m = vi.hoisted(() => ({ preview: vi.fn(), copy: vi.fn() }));
vi.mock("@/lib/pages/fetchOgPreview", () => ({ fetchOgPreview: m.preview }));
vi.mock("../copyStoryImage", () => ({ copyStoryImage: m.copy }));
const page = {
  index: 1,
  title: "Article",
  url: "https://example.org/feature",
  image: null,
  text: "One",
};

it("shares the same page photo across passed passages for this artist and run only", async () => {
  const seen = new Map();
  m.preview.mockResolvedValue({ imageUrl: "https://example.org/photo.jpg" });
  m.copy.mockResolvedValue("stored");
  const results = await Promise.all(
    [page, { ...page, index: 2 }].map(p => storyPagePhoto(p, "one", seen)),
  );
  expect(results).toEqual(["stored", "stored"]);
  expect(m.preview).toHaveBeenCalledTimes(1);
  expect(m.copy).toHaveBeenCalledTimes(1);
  await storyPagePhoto({ ...page, image: "https://example.org/other.jpg" }, "one", seen);
  await storyPagePhoto(page, "two", seen);
  expect(m.copy).toHaveBeenCalledTimes(3);
});
it("never downloads a whole PDF for HTML metadata but can use a verified image", async () => {
  vi.clearAllMocks();
  const pdf = {
    ...page,
    origin: {
      start: 0,
      end: 100,
      digest: "1".repeat(64),
      locator: "p.1",
      vault: { sourceId: "1", revision: "ok" },
    },
  };
  const seen = new Map();
  expect(await storyPagePhoto(pdf, "one", seen)).toBeNull();
  expect(
    await storyPagePhoto({ ...page, url: "https://example.org/bio.PDF?v=2" }, "one", seen),
  ).toBeNull();
  expect(m.preview).not.toHaveBeenCalled();
  await storyPagePhoto({ ...pdf, image: "https://example.org/bio.jpg" }, "one", seen);
  expect(m.copy).toHaveBeenCalledWith("https://example.org/bio.jpg", "one");
});
it("never asks Instagram for a photo behind a caption", async () => {
  vi.clearAllMocks();
  const caption = {
    ...page,
    url: "https://www.instagram.com/p/Code1/",
    origin: {
      start: 0,
      end: 100,
      digest: "1".repeat(64),
      instagram: {
        postId: "1",
        handle: "low",
        postedAt: "2024-05-01T12:00:00.000000Z",
        revision: "1".repeat(64),
      },
    },
  };
  expect(await storyPagePhoto(caption, "one", new Map())).toBeNull();
  expect(m.preview).not.toHaveBeenCalled();
  expect(m.copy).not.toHaveBeenCalled();
});
