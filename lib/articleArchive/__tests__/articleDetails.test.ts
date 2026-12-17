import { it, expect } from "vitest";
import { articleDetails } from "../articleDetails";

it("resolves real article images with caption and credit, dropping related ads, tracking images and duplicate URLs", () => {
  const html = `<head><title>Low’s new sessions</title><meta name="author" content="A. Writer">
 <meta property="og:image" content="/cover.jpg"></head><body>
 <nav><img src="/other.jpg" alt="Low"></nav><article>
 <img src="/cover.jpg" alt="Low on stage">
 <figure><img data-src="//cdn.example/pic.jpg" alt="A concert"><figcaption>Low in Duluth. Photo by A. Person</figcaption></figure>
 <img src="/icon.png" alt="Low"><img src="https://img.example/i?token=private" alt="Low">
 <img src="/another-band.jpg" alt="Another act"><img src="/1.gif" width="1" alt="Low">
 </article><aside><img src="/related.jpg" alt="Low"></aside></body>`;
  const data = articleDetails(html, "https://site.example/articles/low");
  expect(data).toMatchObject({ title: "Low’s new sessions", byline: "A. Writer" });
  expect(data.images).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        url: "https://cdn.example/pic.jpg",
        credit: "A. Person",
        caption: expect.stringContaining("Low in Duluth"),
      }),
      expect.objectContaining({ url: "https://site.example/cover.jpg", caption: "Low on stage" }),
    ]),
  );
  expect(data.images.map(i => i.url)).toEqual([
    "https://site.example/cover.jpg",
    "https://cdn.example/pic.jpg",
    "https://site.example/another-band.jpg",
  ]);
});
it("does not retain temporary credentials in picture provenance", () => {
  const html =
    '<article><img src="/pic.jpg?auth=a"><img src="/pic.jpg?sig=b"><img src="/photo.jpg?width=1080"></article>';
  expect(articleDetails(html, "https://site.example/news").images.map(i => i.url)).toEqual([
    "https://site.example/photo.jpg?width=1080",
  ]);
});
