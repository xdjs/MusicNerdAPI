import { it, expect, vi } from "vitest";
import { archiveModel } from "./archiveModel";
import { postArtistChatHandler } from "@/lib/chat/postArtistChatHandler";
const m = vi.hoisted(() => ({
  model: undefined as unknown,
  archive: vi.fn(),
  search: vi.fn(),
  check: vi.fn(),
}));
vi.mock("ai", async importOriginal => {
  const actual = await importOriginal<typeof import("ai")>();
  return {
    ...actual,
    streamText: (options: Parameters<typeof actual.streamText>[0]) =>
      actual.streamText({ ...options, model: m.model as never }),
  };
});
vi.mock("@/lib/questionResearch/loadResearchArtist", () => ({
  loadResearchArtist: async () => ({ name: "Low" }),
}));
vi.mock("@/lib/questionResearch/getQuestionVisitorKey", () => ({
  getQuestionVisitorKey: async () => "key",
}));
vi.mock("@/lib/questionResearch/reserveQuestionPlanning", () => ({
  reserveQuestionPlanning: vi.fn(),
}));
vi.mock("@/lib/questionResearch/loadPublicLatestResearchOriginals", () => ({
  loadPublicLatestResearchOriginals: async () => [],
}));
vi.mock("@/lib/units/assertDocumentsCurrent", () => ({ assertDocumentsCurrent: m.check }));
vi.mock("@/lib/units/searchUnits", () => ({ searchUnits: m.search }));
vi.mock("@/lib/units/countDocumentUnits", () => ({ countDocumentUnits: async () => new Map() }));
vi.mock("../searchArticles", () => ({ searchArticles: m.archive }));
const id = "10000000-0000-4000-8000-000000000001";
const url = "https://example.org/session";
it("keeps the original passage server-side even when the vault indexes the same URL", async () => {
  const passage =
    "One engineer described the tape machine. " +
    "Studio equipment. ".repeat(37) +
    "deliberate-end-marker";
  m.archive.mockResolvedValue([
    { id, digest: "a".repeat(64), url, title: "Profile", units: 25, passage },
  ]);
  m.search.mockResolvedValue({
    hits: [
      {
        url,
        sourceKind: "vault",
        sourceId: id,
        sourceRevision: "held",
        title: "Profile",
        text: passage,
        locator: "¶1",
      },
    ],
    weak: false,
  });
  const model = archiveModel();
  m.model = model;
  const response = await postArtistChatHandler(
    new Request(url, {
      method: "POST",
      body: JSON.stringify({
        messages: [
          { id: "1", role: "user", parts: [{ type: "text", text: "Which tape machine?" }] },
        ],
      }),
    }),
    id,
  );
  const stream = await response.text();
  expect(model.doStreamCalls).toHaveLength(2);
  expect(JSON.stringify(model.doStreamCalls[1].prompt)).toContain("deliberate-end-marker");
  expect(stream).toContain("A tape machine [1].");
  expect(stream).toContain('"sourceKind":"article"');
  expect(stream).toContain(url);
  expect(stream).not.toContain("deliberate-end-marker");
  expect(stream).not.toContain("musicnerd://");
  expect(m.check).toHaveBeenCalledTimes(2);
});
