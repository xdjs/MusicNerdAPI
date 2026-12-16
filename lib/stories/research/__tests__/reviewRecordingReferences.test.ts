import { expect, it } from "vitest";
import { reviewRecordingReferences } from "../reviewRecordingReferences";
import { a, b, song, page, post, r, brief } from "./fixture";
import { buildPlaybackPrompt } from "../buildPlaybackPrompt";
import { nextResearchStep } from "../nextResearchStep";
import { rankStoryEvidence } from "../rankStoryEvidence";

const short = { ...page, heading: "Turn Again | Day One", document: "Produced by A Rainy Day" };
const note = { ...post, document: "Turn Again, with Studio Red" };

it("flags a track page or a terse caption to an editor when the excerpt rule would hide it", () => {
  const rows = [short, note, short];
  expect(rankStoryEvidence(song, rows)).toEqual([]);
  const refs = reviewRecordingReferences(song, rows);
  expect(refs).toHaveLength(2);
  expect(refs[0]).toMatchObject({
    reason: "heading",
    artistId: a,
    heading: short.heading,
    preview: short.document,
    url: page.url,
    revision: page.revision,
  });
  expect(refs[1]).toMatchObject({
    reason: "short",
    artistId: b,
    heading: null,
    preview: note.document,
  });
  const packet = { ...brief, references: refs, evidence: [] };
  expect(buildPlaybackPrompt(packet).prompt).not.toMatch(/A Rainy Day|Studio Red/);
  const policy = {
    kind: "track",
    targetWindow: "unknown",
    scopes: {},
    prices: { exa: 7000 },
    remainingMicros: 7000,
    receipts: [],
  };
  const step = nextResearchStep(packet, policy);
  expect(step).toMatchObject({ action: "check_stored", maxMicros: 0 });
  const prior = {
    ...policy,
    receipts: [{ key: step.key, until: "2099-01-01T00:00:00.000Z", outcome: "miss" }],
  };
  expect(nextResearchStep(packet, prior).action).toBe("exa");
  expect(nextResearchStep({ ...packet, references: refs.slice(1) }, prior).action).toBe(
    "check_stored",
  );
  expect(
    nextResearchStep({ ...packet, references: [{ ...refs[0], artistId: r }] }, policy).action,
  ).toBe("review_policy");
});
it("retains the heading separately and never infers a version or person", () => {
  const fromPage = { ...short, document: page.document.repeat(25) };
  expect(rankStoryEvidence(song, [fromPage])).toEqual([]);
  const [lead] = reviewRecordingReferences(song, [fromPage]);
  expect(lead.preview.length).toBeLessThanOrEqual(320);
  expect(reviewRecordingReferences({ ...song, recording: null }, [short])).toEqual([]);
  expect(
    reviewRecordingReferences(
      { ...song, artists: [{ ...song.artists[0], recordingConflict: true }] },
      [short],
    ),
  ).toEqual([]);
  expect(
    reviewRecordingReferences(song, [
      null,
      post,
      { ...short, artistId: r },
      { ...short, url: "https://www.instagram.com/p/Missing" },
      { ...short, heading: "Return Again | Day One" },
      { ...short, document: "  " },
      { ...note, document: "Mix engineer", heading: "Turn Again" },
    ]),
  ).toEqual([]);
  expect(
    reviewRecordingReferences(song, [
      short,
      { ...short, document: "different", revision: "8".repeat(64) },
    ]),
  ).toEqual([]);
});
