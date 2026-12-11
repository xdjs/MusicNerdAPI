import { it, expect } from "vitest";
import { NextResponse } from "next/server";
import { validateLoreSuggestionBody } from "@/lib/loreSuggestions/validateLoreSuggestionBody";

it("canonicalizes a public URL: https for a bare domain, no fragment", () => {
  expect(validateLoreSuggestionBody({ url: " pitchfork.com/features/bike-lane#top " })).toEqual({
    url: "https://pitchfork.com/features/bike-lane",
  });
});

it.each([
  null,
  {},
  { url: 5 },
  { url: "javascript:alert(1)" },
  { url: "http://127.0.0.1/a" },
  { url: "http://[::1]/a" },
  { url: "http://192.168.1.4/a" },
  { url: "http://localhost/a" },
  { url: `https://example.com/${"x".repeat(2048)}` },
])("refuses anything that isn't a public website: %j", async body => {
  const result = validateLoreSuggestionBody(body);
  expect(result).toBeInstanceOf(NextResponse);
  const response = result as NextResponse;
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ status: "error", error: "Enter a public website URL" });
});

it.each([
  "https://www.discogs.com/artist/537324-Too-Much-Joy",
  "youtube.com/channel/UCkpm-wUvPJ1oLN1wGTfFodg/videos",
])("rejects a profile submission in both Lore routes: %s", async url => {
  const response = validateLoreSuggestionBody({ url }) as NextResponse;
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({
    error: expect.stringContaining("belong in Links"),
  });
});

it("accepts the band's individual interview as a Lore URL", () => {
  const url = "https://www.youtube.com/watch?v=xfq8ThiVA3k";
  expect(validateLoreSuggestionBody({ url })).toEqual({ url });
});
