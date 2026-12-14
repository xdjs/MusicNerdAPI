import { expect, it } from "vitest";
import { r } from "./fixture";

import {
  track,
  item,
  listing,
  song,
  binding,
  html,
  record,
  outer,
  scope,
  read,
} from "./reviewReleaseCreditsFixture";

it("marks a spelling difference for human review and keeps the full guest name in the comparison", () => {
  const shown = "Turn Again (feat. RENEE)";
  const link = track + "-feat-renee";
  const creditPage = {
    ...record,
    resolvedUrl: link,
    html: html({ ...song, "@id": link, name: shown, creditText: "Featuring: RENEE" }),
  };
  const entry = { "@type": "ListItem", position: 1, item: { ...item, name: shown, "@id": link } };
  const listPage = {
    ...outer,
    html:
      html({ ...listing, track: { ...listing.track, itemListElement: [entry] } }) +
      '<a href="' +
      link +
      '">Song</a>',
  };
  const inspect = (name: string) =>
    read(creditPage, listPage, binding, {
      ...scope,
      target: { ...scope.target, recording: { id: r, title: name } },
    });
  expect(inspect("Turn Again (feat. RENÉE)")).toMatchObject({
    titleReview: true,
    printedTitle: shown,
    lines: [{ role: "featured", printed: "Featuring: RENEE" }],
  });
  expect(inspect("Turn Again (feat. RENEE)")).toMatchObject({ titleReview: false });
  expect(inspect("Turn Again (feat. René)")).toBeNull();
  expect(inspect("Turn Again (feat. Renée) (Club Mix)")).toBeNull();
  expect(inspect("Turn Again")).toBeNull();
});
it("invalidates comparisons when the ledger changes without an edit on the artist page", () => {
  const initial = read();
  const refreshed = read(record, outer, binding, { ...scope, credits: [] });
  expect(refreshed?.lines.map(l => l.status)).toEqual([
    "unlisted_role",
    "unlisted_role",
    "unlisted_role",
  ]);
  expect(refreshed?.revision).not.toBe(initial?.revision);
  const other = read(record, outer, binding, {
    ...scope,
    credits: [{ ...scope.credits[0], sourceUrl: "https://music.example/edited" }, scope.credits[1]],
  });
  expect(other?.revision).not.toBe(initial?.revision);
});
it("ignores denials, another role in a byline and bylines inside a video or album comment", () => {
  for (const creditText of [
    "Produced by Kit and mixed by June",
    "Prod. by Kit for visuals",
    "written by June but not Kit",
    "produced by Kit for tracks 2-4",
    "mixed by nope.com",
    "Mastered by June\u202eKit",
    "Prod by Kit except verse two",
  ]) {
    expect(read({ ...record, html: html({ ...song, creditText }) })).toBeNull();
  }
});
