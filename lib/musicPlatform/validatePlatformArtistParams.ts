import { NextResponse } from "next/server";
import { z } from "zod";
import type { MusicPlatform } from "@/lib/musicPlatform/types";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";

const schema = z.discriminatedUnion(
  "platform",
  [
    z.object({
      platform: z.literal("spotify"),
      platformId: z.string().regex(/^[A-Za-z0-9]{22}$/, "Invalid Spotify artist ID"),
    }),
    z.object({
      platform: z.literal("deezer"),
      platformId: z.string().regex(/^[1-9]\d{0,18}$/, "Invalid Deezer artist ID"),
    }),
  ],
  "platform must be spotify or deezer",
);

/**
 * Validates a platform and an artist id on it.
 *
 * @param platform - The platform from the path.
 * @param platformId - The id from the path.
 * @returns Both, or a 400.
 */
export function validatePlatformArtistParams(
  platform: string,
  platformId: string,
): { platform: MusicPlatform; platformId: string } | NextResponse {
  const parsed = schema.safeParse({ platform, platformId });
  if (parsed.success) return parsed.data;
  return NextResponse.json(
    { status: "error", error: parsed.error.issues[0].message },
    { status: 400, headers: getCorsHeaders() },
  );
}
