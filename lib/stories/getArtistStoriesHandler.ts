import { NextResponse } from "next/server";
import { z } from "zod";
import { getArtistById } from "@/lib/artists/getArtistById";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { readArtistStories } from "@/lib/stories/readArtistStories";

/**
 * `GET /api/artist/{id}/stories`: public. Every story the artist has, newest first.
 *
 * @param id - The artist id from the path.
 * @returns `{ status: "ok", artistId, generatedAt, regenerating, stories }`, or 400 / 404 / 500.
 */
export async function getArtistStoriesHandler(id: string): Promise<NextResponse> {
  const headers = { ...getCorsHeaders(), "Cache-Control": "no-store" };
  if (!z.string().uuid().safeParse(id).success)
    return NextResponse.json(
      { status: "error", error: "artistId must be a UUID" },
      { status: 400, headers },
    );
  try {
    if (!(await getArtistById(id)))
      return NextResponse.json(
        { status: "error", error: "Artist not found" },
        { status: 404, headers },
      );
    const view = await readArtistStories(id);
    return NextResponse.json({ status: "ok", artistId: id, ...view }, { headers });
  } catch (e) {
    console.error("[stories] read error:", e);
    return NextResponse.json(
      { status: "error", error: "Stories are temporarily unavailable" },
      { status: 500, headers },
    );
  }
}
