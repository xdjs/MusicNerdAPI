import { NextResponse } from "next/server";
import { z } from "zod";
import { getArtistById } from "@/lib/artists/getArtistById";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { readArtistStories } from "@/lib/stories/readArtistStories";
import { validateStoriesQuery } from "@/lib/stories/validateStoriesQuery";

/**
 * `GET /api/artist/{id}/stories`: public. The artist's stories, newest first; with `track`
 * and/or `album` in the query, that track's or album's, falling back to the artist's.
 *
 * @param request - The request; its query may carry `track`, `album` and `groupBy=scope`.
 * @param id - The artist id from the path.
 * @returns `{ status: "ok", artistId, generating, stories }`, or 400 / 404 / 500.
 */
export async function getArtistStoriesHandler(request: Request, id: string): Promise<NextResponse> {
  const headers = { ...getCorsHeaders(), "Cache-Control": "no-store" };
  if (!z.string().uuid().safeParse(id).success)
    return NextResponse.json(
      { status: "error", error: "artistId must be a UUID" },
      { status: 400, headers },
    );
  const parsed = validateStoriesQuery(new URL(request.url).searchParams);
  if (parsed instanceof NextResponse) return parsed;
  const { target, grouped } = parsed;
  try {
    if (!(await getArtistById(id)))
      return NextResponse.json(
        { status: "error", error: "Artist not found" },
        { status: 404, headers },
      );
    const view = grouped
      ? await readArtistStories(id, target, "scope")
      : await readArtistStories(id, target);
    return NextResponse.json({ status: "ok", artistId: id, ...view }, { headers });
  } catch (e) {
    console.error("[stories] read error:", e);
    return NextResponse.json(
      { status: "error", error: "Stories are temporarily unavailable" },
      { status: 500, headers },
    );
  }
}
