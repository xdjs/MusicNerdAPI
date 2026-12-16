import { expect, it } from "vitest";
import { a, r, release } from "./fixture";

import { track, song, html, record, read } from "./reviewReleaseCreditsFixture";

it("aligns complete printed lines with recording roles without deciding who collaborated", () => {
  const report = read();
  expect(report).toMatchObject({
    state: "review",
    recordingId: r,
    artistId: a,
    releaseId: release,
    url: track,
    field: "creditText",
    lines: [
      { role: "producer", printed: "prod by Red Pencil and Kit", status: "different_byline" },
      { role: "mixing", printed: "mixed by Kit", status: "unlisted_role" },
      { role: "writer", printed: "written by June", status: "same_print" },
    ],
    skipped: 0,
  });
  expect(JSON.stringify(report)).not.toContain("Hidden content");
  expect(JSON.stringify(report)).not.toContain("something else");
  expect(report?.revision).toMatch(/^[a-f0-9]{64}$/);
  expect(
    read({ ...record, html: html({ ...song, creditText: "mixed by Jude" }) })?.revision,
  ).not.toBe(report?.revision);
});
it("distinguishes a short standalone credit from a description or an album-wide credit", () => {
  const inspect = (description: string) =>
    read({ ...record, html: html({ ...song, creditText: undefined, description }) });
  expect(inspect("Prod. by June")).toMatchObject({
    field: "description",
    lines: [{ role: "producer", printed: "Prod. by June" }],
  });
  for (const text of [
    "The album was produced by Kit.",
    "Prod. by June\nLyrics below",
    "video produced by Day One",
    "Prod. by Jude for the video",
    "mixed by <em>Kit</em>",
    "Written by someone. Listen here!",
    "mixed by https://day.one",
  ]) {
    expect(inspect(text)).toBeNull();
  }
  expect(
    read({
      ...record,
      html: html({
        ...song,
        creditText: "Featuring: Red Pencil\ncontact us for details\nCamera by Sean",
      }),
    }),
  ).toMatchObject({ skipped: 2, lines: [{ role: "featured", printed: "Featuring: Red Pencil" }] });
});
