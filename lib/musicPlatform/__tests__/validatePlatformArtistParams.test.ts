import { NextResponse } from "next/server";
import { expect, it } from "vitest";
import { validatePlatformArtistParams } from "@/lib/musicPlatform/validatePlatformArtistParams";

it.each([
  ["spotify", "4Z8W4fKeB5YxbusRsdQVPb"],
  ["deezer", "11600"],
])("accepts a %s id", (platform, platformId) => {
  expect(validatePlatformArtistParams(platform, platformId)).toEqual({ platform, platformId });
});

it.each([
  ["spotify", "11600", "Invalid Spotify artist ID"],
  ["deezer", "../chart", "Invalid Deezer artist ID"],
  ["tidal", "1", "platform must be spotify or deezer"],
])("rejects %s %s", async (platform, platformId, error) => {
  const response = validatePlatformArtistParams(platform, platformId) as NextResponse;
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ status: "error", error });
});
