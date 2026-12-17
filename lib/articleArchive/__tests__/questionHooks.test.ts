import { expect, it, vi } from "vitest";
import { checkpointQuestionResearch } from "@/lib/questionResearch/checkpointQuestionResearch";
const m = vi.hoisted(() => ({ enqueue: vi.fn(), execute: vi.fn() }));
vi.mock("../queueArticles", () => ({ queueArticles: m.enqueue }));
vi.mock("@/lib/db/db", () => ({
  db: { transaction: (fn: (opts: unknown) => unknown) => fn({ execute: m.execute }) },
}));
vi.mock("@/lib/db/lockArtistRow", () => ({ lockArtistRow: async () => {} }));
vi.mock("@/lib/ownership/findApprovedClaim", () => ({ findApprovedClaim: async () => null }));
it("queues only confirmed, retained web evidence after commit and skips stale leases", async () => {
  const url = "https://example.org/review";
  const job = { artistId: "a", id: "j" } as never;
  const original = {
    url,
    identity: "confirmed",
    destination: "lore",
    provenance: { kind: "original_text" },
  };
  const state = {
    expectedClaimId: null,
    stage: "unresolved",
    originals: [original, { ...original, url: url + "2", identity: "unresolved" }],
  };
  m.execute
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([{ id: "j" }])
    .mockResolvedValueOnce([{ updated_at: "now" }]);
  const write = async () => {
    expect(m.enqueue).not.toHaveBeenCalled();
    state.originals = [];
  };
  await checkpointQuestionResearch(job, state as never, true, write);
  expect(m.enqueue).not.toHaveBeenCalled();
  await checkpointQuestionResearch(job, state as never, true, write);
  expect(m.enqueue).toHaveBeenCalledWith("a", [url]);
  expect(m.enqueue.mock.invocationCallOrder[0]).toBeGreaterThan(
    m.execute.mock.invocationCallOrder[2],
  );
});
