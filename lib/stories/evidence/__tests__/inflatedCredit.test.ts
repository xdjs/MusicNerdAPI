import { expect, it } from "vitest";
import { inflatedCredit } from "../inflatedCredit";
it("distinguishes a sample or instrument from a new recording or production role", () => {
  expect(inflatedCredit("Paper Kite played piano.", "Paper Kite produced the song.")).toBe(true);
  expect(inflatedCredit("The track samples Lou’s voice.", "Lou provided new vocals.")).toBe(true);
  expect(inflatedCredit("The track samples Lou’s voice.", "The song samples Lou’s voice.")).toBe(
    false,
  );
});
