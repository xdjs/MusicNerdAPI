import { expect, it } from "vitest";
import { reportedRoleConflict } from "../reportedRoleConflict";
import { storyEvidenceConflict } from "../storyEvidenceConflict";

const sample =
  "The chorus samples vocals from Mae’s old rehearsal tape. She played the part on piano as a child.";
const notice =
  "A poster listed Blue and Mae for a concert at Star Hall. Mae withdrew from the bill before the event.";
const credit =
  "Update to the credits for Pollen by Blue. The bassist was Mae. The earlier listing for Jo was wrong.";
it.each([
  [sample, "Mae recorded a new piano part for Pollen."],
  [sample, "Mae sang freshly recorded vocals on Pollen."],
  [sample, "Mae returned to the studio to record a new vocal for Pollen."],
  [notice, "Mae performed with Blue at Star Hall."],
  [notice, "Blue and Mae played the concert together."],
  [credit, "Mae produced Pollen for Blue."],
])(
  "withholds a role added to an old recording, a lineup or another byline: %s",
  (document, text) => {
    expect(reportedRoleConflict(document, text)).toBe(true);
    expect(
      storyEvidenceConflict({
        document,
        text,
        kind: "discovery",
        headline: "Pollen",
        relatedName: "Mae",
        subject: "Pollen",
      }),
    ).toBe(true);
  },
);
it.each([
  [sample, "Pollen samples Mae’s vocals."],
  [sample, "Mae played the part on piano."],
  [sample, "Pollen uses a sample of Mae’s old vocal in an entirely new arrangement."],
  [sample + " Mae also returned to record a new vocal.", "Mae recorded a new vocal."],
  [
    sample + " She cut a fresh piano part in the studio later.",
    "Mae recorded a new piano part for the song.",
  ],
  [notice, "Mae and Blue were initially billed for the same show."],
  [notice, "Mae never performed with Blue at Star Hall."],
  [notice + " Blue still performed with Jo the next night.", "Blue performed with Jo."],
  [credit, "Mae was credited on bass."],
  [credit + " Mae co-produced the track too.", "Mae produced Pollen."],
  ["An invitation to make a remix was posted by Mae.", "Listeners can play the record."],
])("keeps accurate paraphrases eligible: %s", (document, text) => {
  expect(reportedRoleConflict(document, text)).toBe(false);
});
it.each([
  "The new track samples Mae's childhood recording.",
  "Mae's sample can be heard in this brand new recording.",
  "The sample is an old tape, not a new vocal.",
  "The group reused the sample without recording a fresh take.",
])("does not rule out a new work that reuses old parts or a denial of a new performance", text => {
  expect(reportedRoleConflict(sample, text)).toBe(false);
});
it("does not mistake a new release for evidence of a fresh performance", () => {
  expect(
    reportedRoleConflict(
      "The new track samples an old home recording of Jo on the flute.",
      "Jo recorded a new flute solo.",
    ),
  ).toBe(true);
});
