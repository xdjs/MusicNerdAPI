import { NextResponse } from "next/server";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { readArtistStories } from "@/lib/stories/readArtistStories";
import type { StoryTarget } from "@/lib/stories/types";

/**
 * The answer to `POST /api/artist/{id}/stories` (xdjs/MusicNerdWeb#1786): the saved stories, as
 * `GET` returns them for the same title, so a client polls this one call until `generating` is
 * false. Read after any job is queued, so `generating` already counts it.
 *
 * @param artistId - The artist.
 * @param target - The track and album the caller asked about.
 * @param researching - Whether a job was started or is already running for this request.
 * @returns The same body as `GET`: 202 while researching, else 200.
 */
export async function storiesResponse(
  artistId: string,
  target: StoryTarget,
  researching = false,
): Promise<NextResponse> {
  const view = await readArtistStories(artistId, target, "grouped");
  return NextResponse.json(
    { status: "ok", artistId, ...view },
    {
      status: researching ? 202 : 200,
      headers: { ...getCorsHeaders(), "Cache-Control": "no-store" },
    },
  );
}
