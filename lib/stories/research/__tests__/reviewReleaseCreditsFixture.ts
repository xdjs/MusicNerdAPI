import { reviewReleaseCredits } from "../reviewReleaseCredits";
import { a, brief, r, release } from "./fixture";

const home = "https://dayone.bandcamp.com";
const album = home + "/album/rooms";
const track = home + "/track/turn-again";
const byArtist = { "@type": "MusicGroup", "@id": home, name: "Day One" };
const item = {
  "@type": "MusicRecording",
  "@id": track,
  name: "Turn Again",
  duration: "P00H02M24S",
};
const listing = {
  "@context": "https://schema.org",
  "@type": "MusicAlbum",
  "@id": album,
  name: "Rooms",
  byArtist,
  track: {
    "@type": "ItemList",
    numberOfItems: 1,
    itemListElement: [{ "@type": "ListItem", position: 1, item }],
  },
};
const song = {
  "@context": "https://schema.org",
  ...item,
  byArtist,
  inAlbum: {
    "@type": "MusicAlbum",
    name: "Rooms",
    albumRelease: [
      { "@type": "MusicRelease", "@id": album },
      { "@type": ["MusicRelease", "Product"], "@id": track + "#edition" },
    ],
  },
  creditText: "prod by Red Pencil and Kit\nmixed by Kit\r\nwritten by June",
  description: "A story about something else",
  lyrics: { text: "Hidden content" },
};
const binding = {
  artistId: a,
  recordingId: r,
  releaseId: release,
  verifiedAlbum: album,
  durationMs: 144971,
  reviewedAt: "2026-09-01T00:00:00Z",
  validUntil: "2027-01-01T00:00:00Z",
};
const clock = new Date("2026-12-12T09:35:00Z");
const html = (value: unknown) =>
  '<script type="application/ld+json">' + JSON.stringify(value) + "</script>";
const record = { status: 200, resolvedUrl: track, html: html(song) };
const outer = {
  status: 200,
  resolvedUrl: album,
  html: html(listing) + '<a href="/track/turn-again">Turn Again</a>',
};
const scope = {
  ...brief,
  credits: [
    {
      creditedAs: "June",
      role: "writer",
      roleAsPrinted: "Songwriter",
      sourceUrl: "https://music.example/track",
    },
    {
      creditedAs: "Day One",
      role: "producer",
      roleAsPrinted: "Producer",
      sourceUrl: "https://music.example/track",
    },
  ],
};
const read = (
  source: unknown = record,
  root: unknown = outer,
  approval: unknown = binding,
  data: unknown = scope,
) => reviewReleaseCredits(data, approval, root, source, clock);

export {
  home,
  album,
  track,
  byArtist,
  item,
  listing,
  song,
  binding,
  clock,
  html,
  record,
  outer,
  scope,
  read,
};
