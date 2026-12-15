import { expect, it } from "vitest";
import { storyEvidenceConflict } from "../storyEvidenceConflict";

const item = {
  kind: "artist",
  artists: ["Serenella", "Jo March"],
  document: "Serenella spoke with Martine Dupont about the piano on the first release.",
  headline: "A borrowed piano",
  text: "Serenella played a borrowed piano.",
} as const;

it("holds a cut-off artist or speaker label on either line, including an unnamed profile excerpt", () => {
  for (const prefix of ["Seren", "Martine Dup", "Jo Mar"]) {
    for (const field of ["headline", "text"]) {
      expect(
        storyEvidenceConflict({ ...item, [field]: prefix + ": A borrowed piano" }),
        prefix,
      ).toBe(true);
    }
  }
  expect(
    storyEvidenceConflict({
      ...item,
      document: "She played a borrowed piano.",
      text: "Seren: She played a borrowed piano.",
    }),
  ).toBe(true);
});

it("does not rewrite real names, times, alternate names in the passage or an exact title", () => {
  for (const text of [
    "Martine Dupont: A piano",
    "Serenella: A piano",
    "Serenella played at 1:34.",
    "Serenella borrowed the piano.",
  ]) {
    expect(storyEvidenceConflict({ ...item, text }), text).toBe(false);
  }
  expect(
    storyEvidenceConflict({ ...item, headline: "Seren: A Piano", subject: "Seren: A Piano" }),
  ).toBe(false);
  expect(
    storyEvidenceConflict({
      ...item,
      document: "Seren: The piano was borrowed.",
      headline: "Seren: A piano",
    }),
  ).toBe(false);
});
