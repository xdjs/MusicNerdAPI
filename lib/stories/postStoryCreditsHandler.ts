import { NextResponse } from "next/server";
import { z } from "zod";
import { validateSignedInArtistRequest } from "@/lib/auth/validateSignedInArtistRequest";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { linkStoriesAmong } from "@/lib/stories/linkStoriesAmong";
import { storyCreditsSchema } from "@/lib/stories/storyCreditsSchema";

const bodySchema = z.object({ with: storyCreditsSchema.min(1) }).strict();

/**
 * `POST /api/artist/{id}/stories/credits`: a player reports the other artists credited on a
 * song by this artist, and stories either side already has that name the other are linked to
 * both (`linkStoriesAmong`). Any signed-in user; reads and links only, with no research and
 * no model call.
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
        { status: "error", error: "with must be one to five artist UUIDs" },
        { status: 400, headers },
      );
    const linked = await linkStoriesAmong([validated.artistId, ...body.data.with]);
    return NextResponse.json({ status: "ok", linked }, { status: 200, headers });
  } catch (e) {
    console.error("[stories] credits error:", e);
    return NextResponse.json(
      { status: "error", error: "Couldn't link those" },
      { status: 500, headers },
    );
  }
}
