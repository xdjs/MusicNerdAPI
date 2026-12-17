import { it, expect, vi } from "vitest";
import { createChatDocuments } from "@/lib/chat/createChatDocuments";
import { createSearchPassagesTool } from "@/lib/chat/createSearchPassagesTool";
import { articleResults } from "../articleResults";
import { validateArtistChatBody } from "@/lib/chat/validateArtistChatBody";
import { keepCurrentCitedTurns } from "@/lib/chat/keepCurrentCitedTurns";

const m = vi.hoisted(() => ({ search: vi.fn(), current: vi.fn() }));
vi.mock("../searchArticles", () => ({ searchArticles: m.search }));
vi.mock("@/lib/units/findCurrentDocuments", () => ({ findCurrentDocuments: m.current }));
const entry = {
  units: 32,
  id: "10000000-0000-4000-8000-000000000001",
  title: "Interview",
  url: "https://press.example/article",
  digest: "a".repeat(64),
  passage: "They discussed a tape recorder near the end.",
};
it("uses an answer from deep in a saved article, cites the publisher and drops it on withdrawal", async () => {
  const docs = createChatDocuments(() => 1);
  m.search.mockResolvedValue([entry]);
  const tool = createSearchPassagesTool("artist", docs, {
    search: async () => ({
      hits: [],
      weak: true,
      signals: { textMatched: false, anyTextMatched: false, bestVectorScore: null },
    }),
    names: ["Low"],
    budget: { remainingTokens: 1000 },
    archived: articleResults,
  });
  const out = await tool.execute!({ query: "tape recorder" }, {
    toolCallId: "s",
    messages: [],
  } as never);
  expect(out).toMatchObject({
    weak: false,
    articles: [{ n: 1, passage: entry.passage }],
    documents: [{ sourceKind: "article", n: 1, sourceId: entry.id }],
  });
  const text = (role: string, t: string) => ({ id: t, role, parts: [{ type: "text", text: t }] });
  const assistant = {
    ...text("assistant", "A tape recorder [1]."),
    parts: [
      { type: "tool-searchPassages", state: "output-available", output: out },
      { type: "text", text: "A tape recorder [1]." },
    ],
  };
  const valid = await validateArtistChatBody(
    new Request("https://example.org", {
      method: "POST",
      body: JSON.stringify({ messages: [text("user", "How?"), assistant, text("user", "When?")] }),
    }),
  );
  if (valid instanceof Response) throw Error("rejected");
  m.current.mockResolvedValueOnce(new Set(["article:" + entry.id + ":" + entry.digest]));
  expect((await keepCurrentCitedTurns(valid.messages, "artist")).prior).toHaveLength(1);
  m.current.mockResolvedValueOnce(new Set());
  const safe = await keepCurrentCitedTurns(valid.messages, "artist");
  expect(safe.prior).toHaveLength(0);
  expect(JSON.stringify(safe)).not.toContain("tape recorder");
});
it("includes the listener’s exact clue when the model rewrites a first question", async () => {
  const docs = createChatDocuments(() => 1);
  m.search.mockResolvedValue([]);
  const tool = createSearchPassagesTool("artist", docs, {
    search: async () => ({
      hits: [],
      weak: true,
      signals: { textMatched: false, anyTextMatched: false, bestVectorScore: null },
    }),
    names: ["Low"],
    question: "Where did they play the banjolele?",
    budget: { remainingTokens: 1000 },
    archived: articleResults,
  });
  await tool.execute!({ query: "rehearsal location" }, { toolCallId: "s", messages: [] } as never);
  const [, q] = m.search.mock.calls.at(-1)!;
  expect(q).toContain("banjolele");
  expect(q).toContain("rehearsal location");
});
