import { expect, it } from "vitest";
import { articleMarkup } from "../articleMarkup";
import { extractVaultText } from "@/lib/sourceExtraction/extractVaultText";
it("removes nested recirculation, sidebars and newsletter prompts without dropping the last paragraph", () => {
  const html =
    '<main><div><p>The related records are discussed here.</p><div class="block-sidebar">Wrong artist</div><div class="wp-block-query">Popular headlines</div><div>Sign up to our newsletter <a>Subscribe</a></div><p>Real credits.</p></div><div>Read next</div><div>News</div></main>';
  expect(extractVaultText(articleMarkup(html).html).text).toBe(
    "The related records are discussed here.\n\nReal credits.",
  );
});
it("preserves an author link and a standalone lead photo credit", () => {
  expect(
    articleMarkup(
      '<article><p class="credit">Words: <a href="/author/sample">Test Writer</a></p><p class="credit">Photo: A. Person</p></article>',
    ),
  ).toMatchObject({ byline: "Test Writer", leadCredit: "A. Person" });
  expect(
    articleMarkup('<article><div class="author"><h3>By Test Author</h3></div></article>').byline,
  ).toBe("Test Author");
});
it("keeps a main column marked has-sidebar while dropping the actual sidebar", () => {
  const content =
    '<main class="has-sidebar"><article class="comments-open"><p>The tape survived.</p><div class="block-sidebar">Trending</div><div>Share article</div><div>Copied to clipboard</div></article></main>';
  expect(extractVaultText(articleMarkup(content).html).text).toBe("The tape survived.");
});
