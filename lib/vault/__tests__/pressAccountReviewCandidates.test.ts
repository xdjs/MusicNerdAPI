import { expect, it } from "vitest";
import { pressAccountReviewCandidates } from "../pressAccountReviewCandidates";

const artist = { spotify: "65m7kUrxeVHpe2Q3HE4Law" };
const spotify = "https://open.spotify.com/artist/65m7kUrxeVHpe2Q3HE4Law";
const instagram = "https://www.instagram.com/chereleworld/?igsh=1";
it("keeps a press-linked account as a review lead only when the exact artist ID is present", () => {
  expect(pressAccountReviewCandidates([spotify, instagram], artist)).toEqual([
    { site: "instagram", id: "chereleworld", url: "https://instagram.com/chereleworld" },
  ]);
  expect(pressAccountReviewCandidates([instagram], artist)).toEqual([]);
  expect(
    pressAccountReviewCandidates([spotify.replace("/artist/", "/album/"), instagram], artist),
  ).toEqual([]);
});
it("does not offer posts, reserved paths, duplicates or replacements for held accounts", () => {
  expect(
    pressAccountReviewCandidates(
      [
        spotify,
        instagram,
        "https://instagram.com/chereleworld",
        "https://instagram.com/p/abc123",
        "https://x.com/explore",
      ],
      artist,
    ),
  ).toHaveLength(1);
  expect(
    pressAccountReviewCandidates([spotify, instagram], { ...artist, instagram: "already-linked" }),
  ).toEqual([]);
});
