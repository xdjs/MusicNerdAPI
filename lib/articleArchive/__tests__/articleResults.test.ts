import { it, expect, vi } from "vitest";
import { articleResults } from "../articleResults";
import { createChatDocuments } from "@/lib/chat/createChatDocuments";
import { createReadUnitsTool } from "@/lib/chat/createReadUnitsTool";
const search = vi.hoisted(() => vi.fn());
vi.mock("../searchArticles", () => ({ searchArticles: search }));
const hit = {
  units: 32,
  id: "10000000-0000-4000-8000-000000000001",
  digest: "a".repeat(64),
  url: "https://press.example/profile",
  title: "A profile",
  passage: "A recording. ".repeat(120),
};
it("binds a citation to the exact revision, gives chat selected evidence and blocks whole-article reads", async () => {
  const cite = vi.fn(() => 3),
    docs = createChatDocuments(cite);
  search.mockResolvedValueOnce([hit]);
  const budget = { remainingTokens: 1200 };
  const x = await articleResults("a", "loop", docs, budget);
  expect(x.articles[0]).toMatchObject({ n: 3, title: hit.title });
  expect(x.documents[0]).toMatchObject({
    sourceKind: "article",
    revision: hit.digest,
    sourceId: hit.id,
  });
  expect(cite).toHaveBeenCalledWith({ title: hit.title, url: hit.url });
  expect(budget.remainingTokens).toBeLessThan(1200);
  const tool = createReadUnitsTool("a", docs, budget);
  expect(
    await tool.execute!({ n: 3 }, { messages: [], toolCallId: "t", context: {} }),
  ).toHaveProperty("error");
});
it("does not number a source the model has no budget to read", async () => {
  const docs = createChatDocuments(() => 3);
  search.mockClear();
  // No database query runs if there is no budget.
  expect((await articleResults("a", "loop", docs, { remainingTokens: 0 })).articles).toEqual([]);
  expect(search).not.toHaveBeenCalled();
  expect(docs.all()).toEqual([]);
});

it("keeps the existing chat available if the archive cannot be read", async () => {
  const docs = createChatDocuments(() => 3);
  search.mockRejectedValueOnce(Error("connection unavailable"));
  expect(await articleResults("a", "loop", docs, { remainingTokens: 2000 })).toEqual({
    articles: [],
    documents: [],
  });
  expect(docs.all()).toEqual([]);
});
