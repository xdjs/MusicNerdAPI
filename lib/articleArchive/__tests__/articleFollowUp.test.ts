import { expect, it, vi } from "vitest";
import { articleResults } from "../articleResults";
import { createChatCitations } from "@/lib/chat/createChatCitations";
import { createChatDocuments } from "@/lib/chat/createChatDocuments";
import { seedCitationsFromPrior } from "@/lib/chat/seedCitationsFromPrior";
const search = vi.hoisted(() => vi.fn());
vi.mock("../searchArticles", () => ({ searchArticles: search }));
const url = "https://press.example/story";
it("can find the rest of a previously numbered short vault copy, keeping both revision checks and the publisher link", async () => {
  const write = vi.fn();
  const docs = createChatDocuments(createChatCitations({ write } as never));
  docs.register({ url, title: "Interview", sourceKind: "vault", sourceId: "v", revision: "r1" });
  const passage =
    "Opening context. ".repeat(49) + "An accordion was hidden near the end of the article.";
  search.mockResolvedValue([{ url, id: "a", title: "Interview", digest: "h", units: 19, passage }]);
  const result = await articleResults("artist", "accordion", docs, { remainingTokens: 1000 });
  expect(result.articles[0]?.passage).toBe(passage);
  expect(result.documents).toMatchObject([{ n: 2, sourceKind: "article", url }]);
  expect(write.mock.calls.map(([part]) => part.url)).toEqual([url, url]);
  const prior = docs.all();
  write.mockClear();
  const follow = createChatDocuments(
    createChatCitations({ write } as never, seedCitationsFromPrior(prior)),
    prior,
  );
  expect(write.mock.calls.map(([part]) => part.url)).toEqual([url, url]);
  expect(follow.all()).toEqual(prior);
  expect(
    (await articleResults("artist", "accordion", follow, { remainingTokens: 1000 })).articles[0].n,
  ).toBe(2);
});
