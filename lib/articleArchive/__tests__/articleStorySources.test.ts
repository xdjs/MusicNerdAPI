import { it, expect, vi } from "vitest";
import { articleStorySources } from "../articleStorySources";
import { artistPassages } from "@/lib/stories/generate/artistPassages";
import { currentPassageSql } from "@/lib/stories/generate/currentPassageSql";
import { storyCitationSchema } from "@/lib/stories/generate/schemas";
import { renderSql } from "@/lib/db/__tests__/renderSql";

const execute = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({ db: { execute } }));
const url = "https://press.example/story";
const vault = { sourceId: "00000000-1234-4000-8000-000000000001", revision: "source" };
const page = {
  url,
  title: "Low",
  text: "Low recorded this track. ".repeat(12),
  vault,
  image: null,
};
const article = { sourceId: "00000000-1234-4000-8000-000000000002", revision: "d".repeat(64) };
it("uses the longer edition for the very same approved source, keeping both revision checks", async () => {
  const body =
    page.text + "The many parts of the tape recorder were eventually found in an old travel case.";
  execute.mockResolvedValueOnce([
    { ...article, url, body, vault: vault.sourceId, originalRevision: vault.revision },
  ]);
  const result = await articleStorySources("a", [page]);
  expect(result).toEqual([{ ...page, text: body, article }]);
  const [passage] = artistPassages("Low", result);
  expect(passage.text).toContain("travel case");
  const parsed = storyCitationSchema.parse(passage);
  expect(parsed.origin?.article).toEqual(article);
  const query = renderSql(currentPassageSql("a", url, parsed.origin!));
  expect(query.text).toContain("article_editions");
  expect(query.params).toContain(article.revision);
  expect(query.params).toContain(vault.revision);
});
it("does not replace a revised source, a PDF or a different revision, or stop research if the index is down", async () => {
  const pages = [{ ...page, locator: "p.1" }, page];
  execute.mockResolvedValueOnce([
    {
      ...article,
      url,
      body: "Something else ".repeat(50),
      vault: vault.sourceId,
      originalRevision: "obsolete",
    },
  ]);
  expect(await articleStorySources("a", pages)).toEqual(pages);
  execute.mockRejectedValueOnce(Error("unavailable"));
  expect(await articleStorySources("a", pages)).toEqual(pages);
});
it("uses the verified cleaned edition when the previous extractor had extra navigation", async () => {
  const body = page.text.trim().slice(0, -40);
  execute.mockResolvedValueOnce([
    { ...article, url, body, vault: vault.sourceId, originalRevision: vault.revision },
  ]);
  expect((await articleStorySources("a", [page]))[0].article).toEqual(article);
});
