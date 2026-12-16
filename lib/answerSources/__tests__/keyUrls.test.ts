import { expect, it } from "vitest";
import type { CaptionCredit } from "@/lib/credits/types";
import { post } from "@/lib/socialSignals/__tests__/post";
import { creditKeyUrls } from "../creditKeyUrls";
import { reelAudioKey } from "../reelAudioKey";
import { signalKeyUrls } from "../signalKeyUrls";

const p = (code: string) => `https://www.instagram.com/p/${code}/`;
const credit = (subject: string, url: string): CaptionCredit => ({
  subject,
  isHandle: false,
  role: "Mixing",
  quote: "Mixed by them",
  url,
  isSelf: false,
});
const get = (pairs: [string, string][], key: string) => pairs.find(([k]) => k === key)?.[1];

it("places statement, same-post, partnership and credit keys", () => {
  const pairs = creditKeyUrls({
    credits: [credit("Zoë", p("A"))],
    statements: [{ quote: "q", topic: "First gig", url: p("B") }],
  });
  expect(get(pairs, "social_statement_B_first_gig")).toBe(p("B"));
  expect(get(pairs, "social_same_post_A")).toBe(p("A"));
  expect(get(pairs, "social_partnership_zoë")).toBe(p("A"));
  expect(get(pairs, "social_credit_zoë")).toBe(p("A"));
  expect(get(pairs, "social_credit_somebody_else")).toBeUndefined();
});

it("places collaborator and shared-audio keys from the artist's posts", () => {
  const pairs = signalKeyUrls(
    [
      post({ url: p("C"), coauthors: ["friend"], isOwnPost: true }),
      post({ url: p("D"), transcript: "words", platform: "instagram", isOwnPost: true }),
    ],
    "artist",
    "Artist",
  );
  expect(get(pairs, "social_collaborator_friend")).toBe(p("C"));
  expect(get(pairs, "social_audio_D")).toBe(p("D"));
});

it("keeps the stored audio key for a reel url", () => {
  expect(reelAudioKey("https://www.instagram.com/reel/AbC/")).toBe(
    "social_audio_https_www_instagram_com_reel_abc",
  );
});
