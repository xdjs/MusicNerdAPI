import { expect, it } from "vitest";
import { findPlaybackTitle } from "../findPlaybackTitle";

it("matches token boundaries and hashtags, without matching unrelated words", () => {
  expect(findPlaybackTitle("Hear #illstay", "I'll Stay")).toBe(5);
  expect(findPlaybackTitle("Hear #ill_stay", "I'll Stay")).toBe(5);
  expect(findPlaybackTitle("Hear I'll stay", "I’ll Stay")).toBe(5);
  expect(findPlaybackTitle("I will stay", "I'll Stay")).toBe(-1);
  expect(findPlaybackTitle("#killem2", "Kill Em")).toBe(-1);
  expect(findPlaybackTitle("we will stay")).toBe(-1);
  expect(findPlaybackTitle("At Noon", "...")).toBe(-1);
});
it("can find a featured credit separated from the title without dropping the featured artist or a version", () => {
  const title = "This Way (feat. Red Pencil)";
  expect(findPlaybackTitle("This Way by Day One feat. Red Pencil", title, ["Day One"])).toBe(0);
  expect(findPlaybackTitle("Yesterday: This Way (featuring Red Pencil).", title)).toBe(11);
  expect(findPlaybackTitle("This Way by Day Two feat. Red Pencil", title, ["Day One"])).toBe(-1);
  expect(findPlaybackTitle("This Way by Day One", title)).toBe(-1);
  expect(findPlaybackTitle("This Way feat. Red Pen", title)).toBe(-1);
  expect(findPlaybackTitle("This Way by Day One. A separate song feat. Red Pencil", title)).toBe(
    -1,
  );
  expect(findPlaybackTitle("This Way (remix) feat. Red Pencil", title)).toBe(-1);
  expect(
    findPlaybackTitle("This Way by Day One feat. Red Pencil", "This Way (Live) (feat. Red Pencil)"),
  ).toBe(-1);
});
it("does not use an edition or version marker as evidence for the unqualified recording", () => {
  for (const text of [
    "Turn Again (Instrumental)",
    "Turn Again - Stripped Version",
    "TURN AGAIN — 2026 Remaster",
    "Turn Again [DJ Ivy Remix]",
    "#Turn_Again - Live at Red House",
    "the acoustic version of “Turn Again”",
    "A cover of Turn Again by Else",
    "Turn Again (ft. Guest) – Remix",
    "Turn Again (Demo) and Turn Again",
    "Turn Again, the radio edit",
    "Turn Again (Sped Up)",
    "Turn Again (deluxe edition)",
  ]) {
    expect(findPlaybackTitle(text, "Turn Again"), text).toBe(-1);
  }
  expect(
    findPlaybackTitle(
      "Turn Again by Day One feat. Red Pencil - Remix",
      "Turn Again (feat. Red Pencil)",
      ["Day One"],
    ),
  ).toBe(-1);
});
it("retains specific editions with matching qualifiers and avoids mistaking ordinary copy for a variant", () => {
  for (const [s, t] of [
    ["Turn Again (Live at Red House)", "Turn Again (Live at Red House)"],
    ["Turn Again (feat. Red Pencil)", "Turn Again (feat. Red Pencil)"],
    ["Turn Again was mixed on an old desk", "Turn Again"],
    ["Turn Again. Live shows followed.", "Turn Again"],
    ["Turn Again — a track built with live drums", "Turn Again"],
    ["Turn Again by Day One features a bass line", "Turn Again"],
    ["Turn Again (feat. Red Pencil)", "Turn Again"],
    ["Live and Let Go", "Live and Let Go"],
  ])
    expect(findPlaybackTitle(s, t), s).toBe(0);
});
