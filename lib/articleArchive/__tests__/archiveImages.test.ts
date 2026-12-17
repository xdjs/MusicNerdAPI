import { it, expect, vi } from "vitest";
import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { archiveImages } from "../archiveImages";
import type { Article } from "../types";
const fetch = vi.hoisted(() => vi.fn());
vi.mock("../fetchPublicBytes", () => ({ fetchPublicBytes: fetch }));
const images = [
  "Sample Band, photo by A",
  "A different band",
  "Sample Band 2",
  "Sample Band 3",
  null,
].map((caption, i) => ({
  caption,
  credit: i === 0 ? "A" : null,
  cover: i === 4,
  url: "https://press.example/" + i,
}));
const page: Article = {
  body: "text",
  byline: null,
  title: "Sample Band in LA",
  status: "ready",
  publishedAt: null,
  images,
  finalUrl: "https://press.example/story",
};
it("keeps relevant images with origin and credit and records download failures", async () => {
  const data = await sharp(randomBytes(400 * 400 * 3), {
    raw: { width: 400, height: 400, channels: 3 },
  })
    .jpeg()
    .toBuffer();
  const finalUrl = "https://cdn.example/page.jpg";
  fetch
    .mockResolvedValue({ status: "ready", mime: "image/jpeg", data, finalUrl })
    .mockResolvedValueOnce({ status: "ready", mime: "image/jpeg", data, finalUrl })
    .mockResolvedValueOnce({
      status: "ready",
      mime: "image/jpeg",
      data: Buffer.alloc(12000),
      finalUrl,
    })
    .mockResolvedValueOnce({ status: "too_large" });
  const photos = await archiveImages(page, "Sample Band", [], Date.now() + 5000);
  expect(photos).toHaveLength(4);
  expect(photos[0]).toMatchObject({
    status: "saved",
    mime: "image/jpeg",
    url: images[0].url,
    credit: "A",
    finalUrl,
  });
  expect(photos[1].status).toBe("unsupported");
  expect(photos[2].status).toBe("too_large");
  expect(photos[3].status).toBe("saved");
  expect(fetch).toHaveBeenCalledTimes(4);
});
it("does not treat an unrelated cover as an artist photo", async () => {
  const result = await archiveImages(
    { ...page, title: "Press roundup", images: [images[4]] },
    "Sample Band",
    [],
    Date.now() + 5000,
  );
  expect(result).toEqual([]);
});
it("recognizes a credited photo with an artist-specific filename and rejects a banner ad", async () => {
  const credited = {
    url: "https://example.com/sample-band-photo-by-O.jpg",
    credit: "O",
    caption: "Photo by O",
    cover: false,
  };
  const ad = { ...images[0], url: "https://example.com/sample-band-970x250.jpg" };
  fetch.mockResolvedValueOnce({ status: "unavailable" });
  const photos = await archiveImages(
    { ...page, images: [credited, ad] },
    "Sample Band",
    [],
    Date.now() + 5000,
  );
  expect(photos.map(i => i.url)).toEqual([credited.url]);
});
