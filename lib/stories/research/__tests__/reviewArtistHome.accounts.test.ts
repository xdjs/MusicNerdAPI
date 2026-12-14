import { expect, it } from "vitest";
import { reviewArtistHome } from "../reviewArtistHome";

import {
  url,
  apple,
  ig,
  yt,
  tiktok,
  bio,
  script,
  binding,
  page,
  ytLead,
  igLead,
  ttLead,
} from "./reviewArtistHomeFixture";

it("ignores reserved routes, private URLs, lookalike hosts, non-channel videos and tracking parameters", () => {
  const sameAs = [
    apple,
    null,
    123,
    "https://instagram.com/stories",
    "https://www.instagram.com/reel",
    "https://instagram.com/..",
    "https://instagram.com@elsewhere.org/a",
    ig + "?token=x",
    yt + "/videos",
    yt.replace("www.youtube.com", "youtube.com.example.org"),
    tiktok + "/video/12",
    "https://127.0.0.1/",
    "https://youtube.com/@dayone",
    "https://instagram.com/p/fake/",
  ];
  expect(reviewArtistHome(binding, { ...page, html: script({ ...bio, sameAs }) })).toMatchObject({
    links: [],
    conflicts: [],
  });
  expect(
    reviewArtistHome(binding, {
      ...page,
      html: script({ ...bio, "@type": "Person", sameAs: [apple, 1, ig, ig + "/", yt] }),
    }),
  ).toMatchObject({ links: [igLead, ytLead] });
});

it("uses query-bearing prior handles and alternate channel tabs to veto a lead, never to make one", () => {
  const conflict = reviewArtistHome(
    {
      ...binding,
      otherLinks: ["https://www.instagram.com/different?hl=en", yt.slice(0, -1) + "a/videos"],
    },
    page,
  );
  expect(conflict).toMatchObject({ links: [ttLead], conflicts: ["instagram", "youtube"] });
  expect(
    reviewArtistHome({ ...binding, otherLinks: [ig + "/?hl=en", yt + "/videos"] }, page)?.conflicts,
  ).toEqual([]);
  const sameAs = [apple, ig + "/?hl=en", yt + "/videos"];
  expect(reviewArtistHome(binding, { ...page, html: script({ ...bio, sameAs }) })?.links).toEqual(
    [],
  );
});

it("rejects a second catalog identity even if declared on another link and normalizes channel IDs case-sensitively", () => {
  const alternate = apple + "1";
  expect(reviewArtistHome({ ...binding, otherLinks: [alternate] }, page)).toBeNull();
  expect(
    reviewArtistHome(binding, {
      ...page,
      html: page.html + '<a href="' + alternate + '">another</a>',
    }),
  ).toBeNull();
  const upper = yt.slice(0, -1) + "A";
  const lower = yt.slice(0, -1) + "a";
  const html = script({ ...bio, sameAs: [apple, upper] });
  expect(
    reviewArtistHome({ ...binding, otherLinks: [lower] }, { resolvedUrl: url, html }),
  ).toMatchObject({ conflicts: ["youtube"], links: [] });
});
