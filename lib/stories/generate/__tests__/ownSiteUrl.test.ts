import { expect, it } from "vitest";
import { ownSiteUrl } from "../ownSiteUrl";

it("knows Music Nerd's own pages from anyone else's", () => {
  expect(ownSiteUrl("https://musicnerd.net/artist/3e569150")).toBe(true);
  expect(ownSiteUrl("https://www.musicnerd.net/artist/x")).toBe(true);
  expect(ownSiteUrl("https://staging.musicnerd.net/")).toBe(true);
  expect(ownSiteUrl("https://notmusicnerd.net/")).toBe(false);
  expect(ownSiteUrl("https://example.org/musicnerd.net")).toBe(false);
  expect(ownSiteUrl("not a url")).toBe(false);
});
