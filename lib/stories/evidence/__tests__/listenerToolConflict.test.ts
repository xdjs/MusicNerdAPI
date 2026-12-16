import { it, expect } from "vitest";
import { listenerToolConflict } from "../listenerToolConflict";

const player =
  "Twin Steps. Ria and Tom. Take the track apart. Mix the stems and play with effects. Open stem player.";
it("vetoes production claims inferred from a listener tool", () => {
  for (const copy of [
    "Ria and Tom recorded Twin Steps with a stem player option for remixing.",
    "Tom mixed Twin Steps with a stem player.",
    "A stem player in the studio",
    "They used a stem player to make Twin Steps.",
    "Twin Steps was produced on an interactive mixer.",
  ])
    expect(listenerToolConflict(player, copy), copy).toBe(true);
  expect(
    listenerToolConflict(
      "Open the interactive mixer for Twin Steps. Mute the drums on this page.",
      "The duo recorded the drums on an interactive mixer.",
    ),
  ).toBe(true);
  expect(
    listenerToolConflict("You can solo the vocal stems of Twin Steps.", "Tom produced Twin Steps."),
  ).toBe(true);
});
it("leaves the genuine experience and independent printed recording details intact", () => {
  for (const claim of [
    "Listeners can mix the stems in the player.",
    "Ria and Tom offer a stem player for Twin Steps.",
    "The player lets you isolate parts and add effects.",
    "Mix the stems yourself",
  ])
    expect(listenerToolConflict(player, claim), claim).toBe(false);
  expect(
    listenerToolConflict(
      player + " Tom recorded the bass in London.",
      "Tom recorded the bass in London.",
    ),
  ).toBe(false);
  expect(
    listenerToolConflict(
      player + " They recorded Twin Steps with a stem player.",
      "They recorded Twin Steps with a stem player.",
    ),
  ).toBe(false);
  expect(
    listenerToolConflict("The drums were captured on tape.", "They recorded the drums on tape."),
  ).toBe(false);
  expect(
    listenerToolConflict("The song Recorded Voices includes a stem player.", "Recorded Voices"),
  ).toBe(false);
});
