import { expect, it } from "vitest";
import { distinctPlaybackSources } from "../distinctPlaybackSources";
import { page, post } from "./fixture";

it("keeps one eligible original per source and drops conflicting data including headings", () => {
  const note = { ...page, heading: "A song", document: "Short note" };
  expect(distinctPlaybackSources([null, note, note, post])).toEqual([note, post]);
  expect(distinctPlaybackSources([note, { ...note, heading: "Other song" }, post])).toEqual([post]);
  for (const patch of [
    { document: " " },
    { document: "x".repeat(10001) },
    { url: "http://localhost" },
    { heading: 42 },
  ]) {
    expect(distinctPlaybackSources([{ ...note, ...patch }])).toEqual([]);
  }
});
