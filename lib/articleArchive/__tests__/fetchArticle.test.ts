import { it, expect, vi } from "vitest";
import { fetchArticle } from "../fetchArticle";
const request = vi.hoisted(() => vi.fn());
vi.mock("../fetchPublicBytes", () => ({ fetchPublicBytes: request }));
const url = "https://press.example/";
const ok = (html: string) =>
  request.mockResolvedValueOnce({
    status: "ready",
    finalUrl: url + "profile",
    mime: "text/html",
    charset: "utf-8",
    data: Buffer.from(html),
  });
it("stores the end of a long article and provenance, excluding navigation and related stories", async () => {
  const prose = "A full essay on recording. ".repeat(4000);
  ok(
    '<title>Artist at home</title><meta name="author" content="Writer"><nav>Ignore</nav><article><p>' +
      prose +
      "</p><p>A final tape loop.</p></article><footer>Copyright</footer>",
  );
  expect(await fetchArticle(url, 8000)).toMatchObject({
    status: "ready",
    body: prose.trim() + "\n\nA final tape loop.",
    title: "Artist at home",
    byline: "Writer",
    finalUrl: url + "profile",
  });
});
it("keeps error states instead of indexing login, truncated or paywall text", async () => {
  for (const status of ["blocked", "unavailable", "too_large"]) {
    request.mockResolvedValueOnce({ status });
    expect(await fetchArticle(url, 1000)).toEqual({ status });
  }
  ok("<article>Verify you are human to continue.</article>");
  expect(await fetchArticle(url, 1000)).toEqual({ status: "blocked" });
  ok(
    '<script type="application/ld+json">{"isAccessibleForFree":false}</script><article>Article teaser only under subscription</article>',
  );
  expect(await fetchArticle(url, 1000)).toEqual({ status: "blocked" });
});
it("preserves the old source identity when cleaning widgets out of a public page", async () => {
  const article = "Low recorded the album by the river. ".repeat(20);
  ok(
    '<head><meta property="og:image" content="/cover.jpg"></head><article><div class="author-name">Test Author</div><p class="credit">Photo: A. Photographer</p><p>' +
      article +
      '</p><div class="more-from-other"><img src="/new.jpg" alt="Low">Other news</div></article>',
  );
  const page = await fetchArticle(url, 1000);
  expect(page).toMatchObject({
    status: "ready",
    byline: "Test Author",
    legacyDigest: expect.stringMatching(/^[0-9a-f]{64}$/),
    images: [expect.objectContaining({ credit: "A. Photographer" })],
  });
  if (page.status !== "ready") throw Error("Expected a readable article");
  expect(page.body).not.toContain("Other news");
});
