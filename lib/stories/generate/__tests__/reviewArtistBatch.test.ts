import { expect, it, vi } from "vitest";
import { reviewArtistBatch } from "../reviewArtistBatch";
const call = vi.hoisted(() => vi.fn());
vi.mock("@/lib/ai/generateObject", () => ({ generateObject: call }));
const previous = [{ headline: "Low played in the bakery", text: "The oven served as their drum." }];
const rows = Array.from({ length: 6 }, (_, i) => ({
  page: {
    index: i + 1,
    url: "https://fixture.example",
    title: "read",
    image: null,
    text: "Proof " + i,
    origin: { start: 0, end: 8, digest: String(i).padStart(64, "0"), locator: "p." + i },
  },
  draft: {
    citIndex: i + 1,
    kind: "artist" as const,
    recommendedArtist: null,
    headline: "Event " + i,
    text: "Specific detail " + i,
  },
}));
it("only keeps reviewed input, deduplicates and can never resurrect a repeat", async () => {
  const reject = vi.fn();
  const repeated = {
    ...rows[2],
    draft: { ...rows[2].draft, headline: "LOW PLAYED IN THE BAKERY!" },
  };
  const near = { ...rows[3], draft: { ...rows[3].draft, text: rows[1].draft.text } };
  const entry = [rows[0], rows[1], repeated, near, rows[4], rows[5]];
  call.mockResolvedValueOnce({ output: { keep: [1, 1, 2, 3, 4, 5, 888] } });
  const out = await reviewArtistBatch("Low", entry, previous, reject);
  expect(out).toEqual([rows[0], rows[1], rows[4]]);
  expect(reject).toHaveBeenCalledWith(repeated.draft, "already_saved");
  expect(reject).toHaveBeenCalledWith(near.draft, "duplicate_event");
  expect(reject).toHaveBeenCalledWith(rows[5].draft, "editorial_hold");
  expect(call.mock.calls[0][0].prompt).not.toContain("fixture.example");
});
it("never fills empty slots when the editorial pass abstains", async () => {
  call.mockResolvedValueOnce({ output: { keep: [] } });
  expect(await reviewArtistBatch("Low", rows, [], vi.fn())).toEqual([]);
});
