import { NextResponse } from "next/server";
import { getArtistById } from "@/lib/artists/getArtistById";
import { validateSignedInArtistRequest } from "@/lib/auth/validateSignedInArtistRequest";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { queueStoriesGenerate } from "@/lib/stories/queueStoriesGenerate";
import { readStoriesRequest } from "@/lib/stories/readStoriesRequest";
import { storiesRequestResponse } from "@/lib/stories/storiesRequestResponse";
import { storyResearchLimitReached } from "@/lib/stories/storyResearchLimitReached";

/**
 * `POST /api/artist/{id}/stories/request`: one call for a client that wants an artist's
 * stories (Sleevenote, 2026-12-21). Returns them when there are some. When there are none it
 * starts the artist's research, or rejoins the live job, and says where to poll. An artist
 * researched with nothing reliable found, or whose research just failed, is told so and
 * no new run is bought (`latestArtistStoriesJob`).
 *
 * @param request - The request, carrying `x-api-key` or `Authorization: Bearer <Privy access token>`.
 * @param id - The artist id from the path.
 * @returns 200 `{ status: "ok", artistId, state, ... }`, 202 while researching, or 400 / 401 / 404 / 429 / 500.
 */
export async function postStoriesRequestHandler(
  request: Request,
  id: string,
): Promise<NextResponse> {
  const headers = getCorsHeaders();
  try {
    const validated = await validateSignedInArtistRequest(request, id);
    if (validated instanceof NextResponse) return validated;
    const { artistId } = validated;
    if (!(await getArtistById(artistId)))
      return NextResponse.json(
        { status: "error", error: "Artist not found" },
        { status: 404, headers },
      );
    const current = await readStoriesRequest(artistId);
    if (current.state === "researching")
      return storiesRequestResponse(request, artistId, current, 202);
    if (current.state !== "not_started") return storiesRequestResponse(request, artistId, current);
    // The day's research allowance only ever refuses a new run, never a read or a rejoin.
    if (await storyResearchLimitReached())
      return NextResponse.json(
        { status: "error", error: "Story research has reached today's limit" },
        { status: 429, headers },
      );
    const job = await queueStoriesGenerate(artistId);
    console.info("[stories] request", { ...validated, ...job });
    return storiesRequestResponse(
      request,
      artistId,
      { state: "researching", jobId: job.jobId },
      202,
    );
  } catch (e) {
    console.error("[stories] request error:", e);
    return NextResponse.json(
      { status: "error", error: "Couldn't start that" },
      { status: 500, headers },
    );
  }
}
