import { expect, it } from "vitest";
import { storyEvidenceConflict } from "../storyEvidenceConflict";
const subject = "Turn Again";
const input = { kind: "discovery", headline: subject, subject, relatedName: "Lou" } as const;
const claim = "Lou played guitar on Turn Again.";

it("holds declined and unconfirmed invitations even when the copy accurately reports a refusal", () => {
  for (const document of [
    "For Turn Again, Lou was asked to play guitar. Lou declined the offer.",
    "Day One invited Lou to the sessions for Turn Again. Lou never accepted.",
    "Lou turned down the invitation to play guitar on Turn Again.",
    "Lou was invited to sing on Turn Again.",
    "For Turn Again the band asked Lou to play guitar.",
    "Lou did not perform on Turn Again.",
  ]) {
    for (const text of [claim, document]) {
      expect(storyEvidenceConflict({ ...input, document, text }), document).toBe(true);
    }
  }
});

it("keeps the actual credit separate from another offer, a quote or a video byline", () => {
  for (const document of [
    claim + " Rue declined the invitation to play.",
    "Rue was invited to sing on Turn Again, but Lou played guitar.",
    "Lou declined to comment. " + claim,
    "Lou was asked to sing. " + claim,
    "Lou was invited to the session and played guitar on Turn Again.",
    "Lou played guitar on Turn Again and declined the tour.",
    "Day One — Turn Again (Official Video). The song features Lou on guitar.",
  ])
    expect(storyEvidenceConflict({ ...input, document, text: claim }), document).toBe(false);
  const broad = "Day One invited Lou to play in the park.";
  expect(storyEvidenceConflict({ ...input, subject: null, document: broad, text: broad })).toBe(
    false,
  );
});

it("rejects a recommendation based only on a declined role when another person played", () => {
  const document = "Lou declined the invitation to play on Turn Again. Rue played guitar instead.";
  expect(storyEvidenceConflict({ ...input, document, text: claim })).toBe(true);
  expect(
    storyEvidenceConflict({
      ...input,
      document,
      relatedName: "Rue",
      text: "Rue played guitar on Turn Again.",
    }),
  ).toBe(false);
});
