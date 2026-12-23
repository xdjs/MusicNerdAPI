import { expect, it } from "vitest";
import { artistPassages } from "../artistPassages";
import type { ArtistDocument } from "../types";

const profile = (
  title: string,
  path: string,
  text = "Lloyd recalled making the record with the band. The first take used a single microphone in the room.",
): ArtistDocument => ({
  title,
  text,
  url: "https://" + path,
  image: null,
});

const elsewhere = [
  profile("Charles Lloyd: A profile", "review.example/news/charles-lloyd-a-profile"),
  profile("Charles Lloyd | Arts", "arts.example/honors/jazz/charles-lloyd"),
  profile("Biography - Charles Lloyd", "charleslloyd.example/biography/"),
  profile("CHARLES LLOYD, BIO", "label.example/Charles_Lloyd_biography.pdf"),
  profile("Charles Lloyd interview: In conversation", "press.example/charles-lloyd-interview"),
];

it("excludes the other musician's profiles before either an artist or a song writer can see them", () => {
  for (const page of elsewhere) {
    expect(artistPassages("Lloyd", [page])).toHaveLength(0);
    expect(artistPassages("Lloyd", [page], undefined, undefined, () => true)).toHaveLength(0);
    expect(artistPassages("Charles Lloyd", [page])).toHaveLength(1);
  }
});

it("does not spend a first story slot or a duplicate text key on another artist", () => {
  const own = profile("Lloyd Discusses ‘You’", "songs.example/lloyd-discusses-you");
  const leads = artistPassages("Lloyd", [...elsewhere, own]);
  expect(leads.map(p => [p.index, p.title])).toEqual([[1, own.title]]);
});

it("leaves an artist's own approved material in scope", () => {
  const page = {
    ...elsewhere[0],
    vault: { sourceId: "10000000-0000-4000-8000-000000000001", revision: "current" },
  };
  expect(artistPassages("Lloyd", [page])).toHaveLength(1);
});
