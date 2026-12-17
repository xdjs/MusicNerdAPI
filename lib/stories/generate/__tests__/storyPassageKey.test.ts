import { expect, it } from "vitest";
import { storyPassageKey } from "../storyPassageKey";
const a = { start: 5, end: 950, digest: "a".repeat(64), locator: "p.1" };
it("recognizes the same passage across URLs while keeping separate paragraphs distinct", () => {
  const id = storyPassageKey(a);
  expect(id).toBe(storyPassageKey({ ...a, locator: "p.300" }));
  expect(id).not.toBe(storyPassageKey({ ...a, start: 12 }));
  expect(id).not.toBe(storyPassageKey({ ...a, digest: "b".repeat(64) }));
});
