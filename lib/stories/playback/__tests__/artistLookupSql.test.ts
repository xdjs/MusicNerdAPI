import { expect, it } from "vitest";
import { renderSql } from "@/lib/db/__tests__/renderSql";
import { artistLookupSql } from "../artistLookupSql";

const apple = { provider: "apple" as const, id: "123" };
const spotify = { provider: "spotify" as const, id: "X".repeat(22) };
const deezer = { provider: "deezer" as const, id: "321" };

it("only consults a reviewed link for a track on the same service", () => {
  for (const track of [undefined, spotify, deezer]) {
    const { text, params } = renderSql(artistLookupSql(apple, track));
    expect(text).not.toContain("recording_artist_links");
    expect(text).toContain("artist_mapping_exclusions");
    expect(params).toContain("apple_music");
    if (track) expect(params).not.toContain(track.id);
  }
});

it.each([apple, spotify, deezer])(
  "uses a parameterized exact pair and both directions of the mapping",
  artist => {
    const track = { ...artist, id: artist === spotify ? "z".repeat(22) : "908765" };
    const { text, params } = renderSql(artistLookupSql(artist, track));
    expect(params).toContain(artist.id);
    expect(params).toContain(track.id);
    expect(text).not.toContain(track.id);
    expect(text).toContain("recording_artist_links");
    expect(text).toContain("story_billing_revision");
    expect(text).toContain("other.platform_id<>");
    expect(text).toContain("l.service_artist_id<>");
    expect(text).toContain("peer.artist_id<>c.artist_id");
    expect(text.includes("catalog_link_was_disconnected")).toBe(artist !== apple);
  },
);

it("keeps the Music Nerd path independent from provider identity queries", () => {
  const id = "aaaa1111-1111-4111-8111-111111111111";
  const { text, params } = renderSql(artistLookupSql({ provider: "musicnerd", id }, apple));
  expect(params).toEqual([id]);
  expect(text).not.toContain("recording_artist_links");
  expect(text).not.toContain("artist_id_mappings");
});
