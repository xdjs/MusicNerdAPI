import { expect, it } from "vitest";
import { promoPenalty } from "../promoPenalty";

it("costs nothing for a story and more for each different sales phrase, up to a ceiling", () => {
  expect(promoPenalty("I wrote this in my grandmother's kitchen and kept her piano.")).toBe(0);
  const one = promoPenalty("We recorded it in a barn. Link in bio.");
  const two = promoPenalty("We recorded it in a barn. OUT NOW, link in bio, LINK IN BIO.");
  expect(one).toBeGreaterThan(0);
  expect(two).toBe(one * 2);
  const many = promoPenalty(
    "Out now! Link in bio. Pre-save, preorder the vinyl, tickets on sale, tour dates, merch, use code LOW.",
  );
  expect(many).toBeGreaterThan(two);
  expect(many).toBe(promoPenalty("Out now, link in bio, tickets on sale, tour dates, merch"));
});

it("does not mistake ordinary words for sales copy", () => {
  expect(
    promoPenalty("The outro is now longer. We toured for dates in June, then merchants."),
  ).toBe(0);
});
