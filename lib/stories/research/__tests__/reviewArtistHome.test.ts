import { expect, it } from "vitest";
import { extractOutboundLinks } from "@/lib/pages/extractOutboundLinks";
import { reviewArtistHome } from "../reviewArtistHome";
import { a } from "./fixture";

import {
  url,
  apple,
  ig,
  bio,
  script,
  binding,
  page,
  ytLead,
  igLead,
  ttLead,
} from "./reviewArtistHomeFixture";

it("recovers catalog-anchored leads from artist metadata that visible anchors miss", () => {
  expect(extractOutboundLinks(page.html, url)).toEqual([]);
  expect(reviewArtistHome(binding, page)).toEqual({
    state: "inspect",
    artistId: a,
    source: url,
    links: [igLead, ytLead, ttLead],
    conflicts: [],
  });
  expect(reviewArtistHome({ ...binding, gaps: ["youtube"] }, page)?.links).toEqual([ytLead]);
});
it("keeps an alternate resolver, prior handle or conflicting page anchor from silently winning", () => {
  const old = "https://instagram.com/oldname/";
  for (const [b, p] of [
    [{ ...binding, otherLinks: [old] }, page],
    [binding, { ...page, html: page.html + `<a href="${old}">new</a>` }],
    [binding, { ...page, html: script({ ...bio, sameAs: [...bio.sameAs, old] }) }],
  ]) {
    expect(reviewArtistHome(b, p)).toMatchObject({
      links: [ytLead, ttLead],
      conflicts: ["instagram"],
    });
  }
  expect(
    reviewArtistHome(
      {
        ...binding,
        otherLinks: [
          ig.toUpperCase().replace("HTTPS", "https") + "/",
          ig + "/p/1",
          "https://www.instagram.com/p/test",
        ],
      },
      page,
    )?.links,
  ).toContainEqual(igLead);
});
it("does not infer ownership, switch catalogs, apply redirects or take a name match alone", () => {
  for (const change of [
    { verifiedHome: url + "other" },
    { name: "Two" },
    { appleArtistId: "17898" },
    { appleArtistId: "" },
    { gaps: [] },
    { gaps: ["x"] },
    { otherLinks: Array(51).fill(ig) },
    { artistId: "abc" },
  ])
    expect(reviewArtistHome({ ...binding, ...change }, page)).toBeNull();
  for (const change of [
    { name: "Day Two" },
    { url: url + "other" },
    { "@context": "https://example.org" },
    { "@type": "Article" },
    { sameAs: [ig] },
    { sameAs: [apple, apple + "2", ig] },
    { sameAs: [apple, ig, "https://music.apple.com/us/artist/band/17334"] },
  ]) {
    expect(reviewArtistHome(binding, { ...page, html: script({ ...bio, ...change }) })).toBeNull();
  }
  expect(reviewArtistHome(binding, { ...page, resolvedUrl: url + "other" })).toBeNull();
});
it("reads one bounded artist object only, ignores scripts and fails closed on ambiguous identity", () => {
  for (const html of [
    page.html + page.html,
    "",
    script([bio]),
    "<!--" + page.html + "-->",
    `<script>${JSON.stringify(bio)}</script>`,
    "<script type='application/ld+json'>{oops</script>",
    page.html + "x".repeat(1000000),
    script({ ...bio, sameAs: [apple, ...Array(64).fill(ig)] }),
  ]) {
    expect(reviewArtistHome(binding, { ...page, html })).toBeNull();
  }
});
