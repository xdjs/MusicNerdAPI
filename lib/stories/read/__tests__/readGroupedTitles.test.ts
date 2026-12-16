import { expect, it, vi } from "vitest";
import { readGroupedTitles } from "../readGroupedTitles";
import { readQuerySchema } from "../schemas";
import { a, matched, releaseId } from "../../playback/__tests__/selectPlaybackFixture";
const m = vi.hoisted(() => ({ execute: vi.fn(), load: vi.fn(), subject: vi.fn(), db: vi.fn() }));
vi.mock("@/lib/db/db", () => ({ db: { transaction: m.db } }));
vi.mock("../loadTitleSubject", () => ({ loadTitleSubject: m.subject }));
vi.mock("../hasStoryReviews", () => ({ hasStoryReviews: async () => true }));
vi.mock("../loadStoryList", () => ({ loadStoryList: m.load }));
it("checks the job before content and resolves the requested album separately in one snapshot", async () => {
  const tx = { execute: m.execute };
  m.db.mockImplementation(cb => cb(tx));
  m.execute.mockResolvedValue([{ id: a }]);
  m.load.mockResolvedValue({ cards: [] });
  const target = { track: "Song", album: "Album" };
  m.subject
    .mockResolvedValueOnce({ ...matched, releaseId: null })
    .mockResolvedValueOnce({ releaseId });
  const q = readQuerySchema.parse({ ...target, groupBy: "scope" });
  expect(await readGroupedTitles(a, q)).toEqual({
    generating: true,
    stories: { track: [], album: [], artist: [] },
  });
  expect(m.db).toHaveBeenCalledWith(expect.any(Function), {
    isolationLevel: "repeatable read",
    accessMode: "read only",
  });
  expect(m.execute.mock.invocationCallOrder[0]).toBeLessThan(m.load.mock.invocationCallOrder[0]);
  expect(m.load).toHaveBeenCalledWith(tx, a, matched, target, true);
});
