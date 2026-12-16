import { beforeEach, expect, it, vi } from "vitest";
import { findAnswerSourceUrls } from "../findAnswerSourceUrls";

const m = vi.hoisted(() => ({ profile: vi.fn(), credits: vi.fn(), posts: vi.fn() }));
vi.mock("../profileKeyUrls", () => ({ profileKeyUrls: m.profile }));
vi.mock("@/lib/credits/getSocialCredits", () => ({ getSocialCredits: m.credits }));
vi.mock("@/lib/instagram/getSocialPostsOrNull", () => ({ getSocialPostsOrNull: m.posts }));
const artist = { id: "a", name: "Artist", instagram: "artist" };
const url = "https://www.instagram.com/p/B/";
beforeEach(() => {
  vi.resetAllMocks();
  m.profile.mockResolvedValue([]);
  m.credits.mockResolvedValue({ credits: [], statements: [{ quote: "", topic: "Gig", url }] });
  m.posts.mockResolvedValue(null);
});

it("reads only what the keys need", async () => {
  await findAnswerSourceUrls(artist, ["static_question"]);
  expect(m.credits).not.toHaveBeenCalled();
  expect(m.posts).not.toHaveBeenCalled();
});
it("returns a url for a key it can place and nothing for one it can't", async () => {
  const keys = ["social_statement_B_gig", "social_statement_B_other", "social_theme_hashtag_x"];
  expect([...(await findAnswerSourceUrls(artist, keys))]).toEqual([[keys[0], url]]);
});
it("drops a url that isn't safe to show", async () => {
  m.profile.mockResolvedValue([["profile_recent_x", "javascript:alert(1)"]]);
  expect((await findAnswerSourceUrls(artist, ["profile_recent_x"])).size).toBe(0);
});
