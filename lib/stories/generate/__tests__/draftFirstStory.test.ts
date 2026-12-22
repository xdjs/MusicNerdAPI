import { expect, it, vi } from "vitest";
import { draftFirstStory } from "../draftFirstStory";

const m = vi.hoisted(() => ({ write: vi.fn(), verify: vi.fn() }));
vi.mock("../writeArtistPassage", () => ({ writeArtistPassage: m.write }));
vi.mock("../verifyStoryDrafts", () => ({ verifyStoryDrafts: m.verify }));

const lead = {
  index: 2,
  url: "https://example.org",
  title: "Interview",
  text: "text",
  image: null,
  origin: { digest: "a".repeat(64), start: 0, end: 4 },
};
const draft = { kind: "artist", headline: "One moment", text: "More to tell", citIndex: 2 };

it("does not turn a general artist story into a song check", async () => {
  m.write.mockResolvedValueOnce(draft);
  m.verify.mockResolvedValueOnce([{ draft, page: lead }]);
  expect(await draftFirstStory("10cc", lead, 9000)).toMatchObject({ draft, page: lead });
  expect(m.verify.mock.calls[0][3]).toBeUndefined();
});

it("does not try to check an empty draft", async () => {
  m.write.mockResolvedValueOnce({ ...draft, text: "" });
  m.verify.mockClear();
  await expect(draftFirstStory("10cc", lead, 9000, "Donna")).rejects.toThrow("empty_copy");
  expect(m.verify).not.toHaveBeenCalled();
});
