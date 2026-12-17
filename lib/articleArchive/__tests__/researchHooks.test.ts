import { it, expect, vi, beforeEach } from "vitest";
import { goodPage, searchRun, hit } from "@/lib/vault/__tests__/searchRun";
import { saveCandidateSource } from "@/lib/vault/saveCandidateSource";
import { getResearchAdvanceHandler } from "@/lib/research/getResearchAdvanceHandler";
import { gatherStoryResearch } from "@/lib/stories/generate/gatherStoryResearch";
const m = vi.hoisted(() => ({ enqueue: vi.fn(), tick: vi.fn(), search: vi.fn(), due: vi.fn() }));
vi.mock("../queueArticles", () => ({ queueArticles: m.enqueue }));
vi.mock("../advanceArticleArchive", () => ({ advanceArticleArchive: m.tick }));
vi.mock("@/lib/research/advanceResearch", () => ({
  advanceResearch: async () => ({ ran: false }),
}));
vi.mock("@/lib/oauth/pruneOAuthTokens", () => ({ pruneOAuthTokens: async () => 0 }));
vi.mock("@/lib/latestProviders/refreshAllDueLatestSnapshots", () => ({
  refreshAllDueLatestSnapshots: m.due,
}));
vi.mock("@/lib/vault/insertVaultSource", () => ({
  insertVaultSource: async (row: { url: string }) => row,
}));
vi.mock("@/lib/identity/nameIsAmbiguousInDirectory", () => ({
  nameIsAmbiguousInDirectory: async () => false,
}));
vi.mock("@/lib/lore/getArtistDoc", () => ({ getArtistDoc: async () => null }));
vi.mock("@/lib/exa/searchExa", () => ({ searchExa: m.search }));
vi.mock("@/lib/stories/generate/artistStorySources", () => ({
  artistStorySources: async () => [],
}));
vi.mock("@/lib/stories/generate/artistStoryHistory", () => ({
  artistStoryHistory: async () => [],
}));
vi.mock("@/lib/stories/generate/publicStoryDocuments", () => ({
  publicStoryDocuments: async (_: string, d: unknown) => d,
}));
vi.mock("@/lib/stories/generate/selectArtistLeads", () => ({ selectArtistLeads: async () => [] }));
const url = "https://press.example/news";
beforeEach(() => {
  vi.clearAllMocks();
  m.search.mockResolvedValue([{ url, title: "Grimes", text: goodPage.fullText, image: null }]);
});
it("retains article leads even if the writer never makes a story", async () => {
  await gatherStoryResearch("a1", "Grimes");
  expect(m.enqueue).toHaveBeenCalledWith("a1", [url]);
});
it("includes album and track hints from a release request", async () => {
  const target = { track: "A Song", album: "A Record" };
  await gatherStoryResearch("a1", "Grimes", target);
  expect(m.enqueue).toHaveBeenCalledWith("a1", [url], target);
});
it("only passes verified article sources from source search", async () => {
  await saveCandidateSource(searchRun(), { result: hit(url), page: goodPage }, "undecided");
  expect(m.enqueue).not.toHaveBeenCalled();
  await saveCandidateSource(searchRun(), { result: hit(url), page: goodPage }, "about-artist");
  expect(m.enqueue).toHaveBeenCalledWith("a1", [url]);
});
it("runs on authenticated ticks only, after existing work", async () => {
  const get = () =>
    getResearchAdvanceHandler(new Request(url, { headers: { authorization: "Bearer scheduled" } }));
  try {
    vi.stubEnv("CRON_SECRET", "");
    await get();
    expect(m.tick).not.toHaveBeenCalled();
    vi.stubEnv("CRON_SECRET", "scheduled");
    await get();
    expect(m.tick).toHaveBeenCalledTimes(1);
    expect(m.tick.mock.invocationCallOrder[0]).toBeGreaterThan(m.due.mock.invocationCallOrder[1]);
  } finally {
    vi.unstubAllEnvs();
  }
});
