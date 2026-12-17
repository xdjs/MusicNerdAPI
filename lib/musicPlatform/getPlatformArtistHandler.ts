import { NextResponse } from "next/server";
import { getDeezerArtist } from "@/lib/musicPlatform/getDeezerArtist";
import { getSpotifyArtist } from "@/lib/musicPlatform/getSpotifyArtist";
import { validatePlatformArtistParams } from "@/lib/musicPlatform/validatePlatformArtistParams";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";

const PLATFORMS = {
  spotify: { label: "Spotify", read: getSpotifyArtist },
  deezer: { label: "Deezer", read: getDeezerArtist },
};

/**
 * Handles GET /api/platforms/{platform}/artists/{platformId} (public).
 *
 * @param platform - The platform from the path.
 * @param platformId - The artist's id on it, from the path.
 * @returns 200 `{ status, artist }`; 400, 404 or 503.
 */
export async function getPlatformArtistHandler(
  platform: string,
  platformId: string,
): Promise<NextResponse> {
  const headers = getCorsHeaders();
  const fail = (status: number, error: string) =>
    NextResponse.json({ status: "error", error }, { status, headers });
  const params = validatePlatformArtistParams(platform, platformId);
  if (params instanceof NextResponse) return params;
  const { label, read } = PLATFORMS[params.platform];
  try {
    const artist = await read(params.platformId);
    if (!artist) return fail(404, `Artist not found on ${label}`);
    return NextResponse.json({ status: "ok", artist }, { headers });
  } catch (error) {
    console.error(`[platforms] ${label} is unavailable`, error);
    return fail(503, `${label} is temporarily unavailable`);
  }
}
