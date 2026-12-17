import { expect, it } from "vitest";
import { distinctPassage } from "../distinctPassage";
import type { StoryCitation } from "../types";
const paper: StoryCitation = {
  index: 1,
  title: "A",
  url: "https://p.example/a",
  image: null,
  text: "first",
  origin: { start: 0, end: 980, digest: "d".repeat(64), locator: "p.1" },
};
const change = (newFields: Partial<NonNullable<StoryCitation["origin"]>>) => ({
  ...paper,
  index: 2,
  origin: { ...paper.origin!, ...newFields },
});
it("keeps different PDF pages and independent portions of the same article", () => {
  expect(distinctPassage(change({ locator: "p.2", digest: "e".repeat(64) }), [paper])).toBe(true);
  expect(distinctPassage(change({ start: 900, end: 2100 }), [paper])).toBe(true);
  expect(distinctPassage(change({ start: 20, end: 750 }), [paper])).toBe(false);
  expect(distinctPassage({ ...paper, index: 2, url: "https://copy.example" }, [paper])).toBe(false);
  expect(distinctPassage({ ...paper, index: 2, origin: undefined }, [paper])).toBe(false);
});
