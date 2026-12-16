import { describe, expect, it } from "vitest";
import { isOwnPageRequest } from "@/lib/artistSearch/isOwnPageRequest";

const from = (origin?: string) =>
  new Request("https://api.test/api/searchArtists", {
    method: "POST",
    headers: origin ? { Origin: origin } : {},
  });

describe("isOwnPageRequest", () => {
  it.each([
    "https://musicnerd.net",
    "https://www.musicnerd.net",
    "https://staging.musicnerd.net",
    "https://music-nerd-git-main-musicnerd.vercel.app",
    "https://localhost:3000",
  ])("is true for Music Nerd's own page at %s", origin => {
    expect(isOwnPageRequest(from(origin))).toBe(true);
  });

  it.each([
    undefined,
    "https://docs.musicnerd.net",
    "https://sleevenote.example",
    "https://evilmusicnerd.net",
    "https://music-nerd-x-other.vercel.app",
    "not a url",
  ])("is false for an API client (Origin %s)", origin => {
    expect(isOwnPageRequest(from(origin))).toBe(false);
  });
});
