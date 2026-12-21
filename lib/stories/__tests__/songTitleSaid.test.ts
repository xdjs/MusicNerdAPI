import { expect, it } from "vitest";
import { songTitleSaid } from "@/lib/stories/songTitleSaid";

it("reads two services' spellings of one title the same", () => {
  expect(songTitleSaid("Peaches & Cream")).toBe(songTitleSaid("Peaches and Cream"));
  expect(songTitleSaid("Peaches & Cream (feat. P. Diddy)")).toBe("peaches and cream");
  expect(songTitleSaid("Me + You")).toBe(songTitleSaid("Me & You"));
  expect(songTitleSaid("I'm Not In Love")).toBe(songTitleSaid("I’m Not in Love"));
});

it("keeps different titles apart, and is empty when nothing is sayable", () => {
  expect(songTitleSaid("Peaches")).not.toBe(songTitleSaid("Peaches & Cream"));
  expect(songTitleSaid("???")).toBe("");
});
