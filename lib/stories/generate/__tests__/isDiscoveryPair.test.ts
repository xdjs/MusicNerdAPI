import { expect, it } from "vitest";
import { isDiscoveryPair } from "../isDiscoveryPair";
it("needs explicit evidence for overlapping names in artist-page research", () => {
  expect(
    isDiscoveryPair("Bio Ritmo", "Ritmo Machine", "Bio Ritmo toured with Ritmo Machine."),
  ).toBe(true);
  expect(isDiscoveryPair("Bio Ritmo", "Ritmo Machine", "Ritmo Machine toured.")).toBe(false);
  expect(isDiscoveryPair("Bio Ritmo", "Orquesta Akokán", "")).toBe(true);
});
it("rejects a normalized match, a fragment and punctuation-only names", () => {
  for (const pick of ["", "?!", "latasha", "LATASHÁ", "La-Tasha"]) {
    expect(isDiscoveryPair("LATASHÁ", pick, "LATASHÁ played with " + pick)).toBe(false);
  }
  expect(isDiscoveryPair("The   Owls", "Owls", "The Owls recorded as Owls.")).toBe(false);
});
it("accepts a named recording participant without requiring every billed artist in that sentence", () => {
  expect(isDiscoveryPair("Red Chair", "Red Pencil")).toBe(true);
  expect(isDiscoveryPair("Red Chair", "RED-CHAIR")).toBe(false);
});
it("allows a longer overlapping name only with independent mentions and a named credit", () => {
  const page = "Turn Again by Day One credits Day One Orchestra for its string arrangement.";
  expect(isDiscoveryPair("Day One", "Day One Orchestra", page)).toBe(true);
  for (const copy of [
    undefined,
    "Day One Orchestra wrote the score.",
    "Day One changed its name to Day One Orchestra.",
    "Day One is sometimes credited as Day One Orchestra.",
    "Day One played under the name Day One Orchestra.",
  ])
    expect(isDiscoveryPair("Day One", "Day One Orchestra", copy)).toBe(false);
  expect(
    isDiscoveryPair("Day One", "The Day One", "Day One credits The Day One as a writer."),
  ).toBe(false);
  expect(isDiscoveryPair("Day One", "Day One Official", "Day One credits Day One Official.")).toBe(
    false,
  );
});
