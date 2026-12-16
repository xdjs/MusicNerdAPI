import { expect, it } from "vitest";
import { storyEvidenceConflict } from "../storyEvidenceConflict";

const track = { kind: "track", subject: "Turning Back", headline: "Turning Back" } as const;
const intro =
  "The album opens with a judge stumbling over a name. The intro leads into “Turning Back.”";
const text = "Turning Back opens with a judge stumbling over a name.";
it("keeps an album introduction before a song out of that song's first seconds", () => {
  for (const document of [
    intro,
    "The court skit comes before Turning Back.",
    "The introduction leads into a rush of guitars on “Turning Back.”",
  ]) {
    expect(storyEvidenceConflict({ ...track, document, text }), document).toBe(true);
    expect(
      storyEvidenceConflict({ ...track, document, headline: text, text: "A judge reads a name." }),
    ).toBe(true);
  }
});

it("keeps accurate sequence, the song's own intro and unrelated transitions", () => {
  for (const [document, copy] of [
    [intro, "A judge reads a name before Turning Back."],
    ["Turning Back opens with a judge. The intro leads into its chorus.", text],
    ["The skit leads into Another Song. Turning Back opens with a judge.", text],
    [
      "The skit leads into Turning Back. Turning Back begins with drums.",
      "Turning Back begins with drums.",
    ],
    ["The intro to Turning Back is a courtroom scene.", text],
  ])
    expect(storyEvidenceConflict({ ...track, document, text: copy }), document).toBe(false);
  expect(
    storyEvidenceConflict({
      ...track,
      kind: "album",
      document: intro,
      text: "The album opens with a judge.",
    }),
  ).toBe(false);
});
