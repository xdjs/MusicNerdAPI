import { NextResponse } from "next/server";
import { z } from "zod";
import { validateSignedInArtistRequest } from "@/lib/auth/validateSignedInArtistRequest";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { ISRC } from "@/lib/recordings/const";
import { linkStoriesAmong } from "@/lib/stories/linkStoriesAmong";
import { recordingCreditsOf } from "@/lib/stories/recordingCreditsOf";
import { songCreditsOf } from "@/lib/stories/songCreditsOf";

const bodySchema = z
  .object({
    song: z
      .string()
      .regex(/^[A-Za-z0-9]{22}$/)
      .optional(),
    isrc: z.string().regex(ISRC).optional(),
  })
  .strict()
  .refine(body => body.song || body.isrc);

/**
 * `POST /api/artist/{id}/stories/credits`: a player names the song it is playing, by its
 * ISRC or Spotify track ID. The API reads who is credited on it (`recordingCreditsOf`,
 * `songCreditsOf`) and, when this artist is
 * one of them, links stories any of them already has that name another
 * (`linkStoriesAmong`). Who shares a song is never taken from the caller. Any signed-in
 * user; reads and links only, with no research and no model call.
 *
 * @param request - The request, carrying `Authorization: Bearer <Privy access token>`.
 * @param id - The artist id from the path.
 * @returns 200 `{ status: "ok", linked }`, or 400 / 401 / 500.
 */
export async function postStoryCreditsHandler(request: Request, id: string): Promise<NextResponse> {
  const headers = getCorsHeaders();
  try {
    const validated = await validateSignedInArtistRequest(request, id);
    if (validated instanceof NextResponse) return validated;
    const body = bodySchema.safeParse(await request.json().catch(() => null));
    if (!body.success)
      return NextResponse.json(
        { status: "error", error: "song must be a Spotify track ID, or isrc a recording code" },
        { status: 400, headers },
      );
    const { song, isrc } = body.data;
    let credited = isrc ? await recordingCreditsOf(isrc) : [];
    if (song && !credited.length) credited = await songCreditsOf(song);
    const linked = credited.includes(validated.artistId) ? await linkStoriesAmong(credited) : 0;
    return NextResponse.json({ status: "ok", linked }, { status: 200, headers });
  } catch (e) {
    console.error("[stories] credits error:", e);
    return NextResponse.json(
      { status: "error", error: "Couldn't link those" },
      { status: 500, headers },
    );
  }
}
