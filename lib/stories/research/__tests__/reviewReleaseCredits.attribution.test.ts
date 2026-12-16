import { expect, it } from "vitest";

import {
  home,
  album,
  track,
  byArtist,
  item,
  listing,
  song,
  html,
  record,
  outer,
  read,
} from "./reviewReleaseCreditsFixture";

it("does not copy another song, another album, a guest, version or stale identity", () => {
  for (const data of [
    { ...song, name: "Turn Again (Instrumental)" },
    { ...song, byArtist: { ...byArtist, "@id": home + "x" } },
    { ...song, byArtist: { ...byArtist, name: "Day Won" } },
    { ...song, duration: "P00H02M25S" },
    { ...song, inAlbum: { ...song.inAlbum, name: "Rooms Deluxe" } },
    {
      ...song,
      inAlbum: {
        ...song.inAlbum,
        albumRelease: [{ "@type": "MusicRelease", "@id": album + "-deluxe" }],
      },
    },
    { ...song, "@type": "MusicAlbum" },
    { ...song, "@context": "https://other.example" },
    { ...song, creditText: "this is just a song title", description: "mixed by June" },
  ])
    expect(read({ ...record, html: html(data) })).toBeNull();
  const [entry] = listing.track.itemListElement;
  for (const bad of [
    { ...listing, byArtist: { ...byArtist, name: "DAY THREE" } },
    { ...listing, name: "Rooms (Reissue)" },
    { ...listing, track: { ...listing.track, itemListElement: [entry, entry], numberOfItems: 2 } },
    {
      ...listing,
      track: {
        ...listing.track,
        itemListElement: [{ ...entry, item: { ...item, duration: "P00H00M01S" } }],
      },
    },
    {
      ...listing,
      track: {
        ...listing.track,
        itemListElement: [{ ...entry, item: { ...item, name: "Turn Again (feat. Kit)" } }],
      },
    },
    {
      ...listing,
      track: {
        ...listing.track,
        itemListElement: [{ ...entry, item: { ...item, "@id": track + "-live" } }],
      },
    },
  ])
    expect(
      read(record, { ...outer, html: html(bad) + outer.html.slice(html(listing).length) }),
    ).toBeNull();
});
