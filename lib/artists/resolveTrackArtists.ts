import { hasStoryReviews } from "@/lib/stories/read/hasStoryReviews";
import { NextResponse } from "next/server";
import { db } from "@/lib/db/db";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { loadPlaybackSubject } from "@/lib/stories/playback/loadPlaybackSubject";
import { trackLookupSchema } from "@/lib/stories/read/serviceSchemas";

/** A service track is a placement. Never run directory search or create an artist from it. */
export async function resolveTrackArtists(params: URLSearchParams) {
  const headers = { ...getCorsHeaders(), "Cache-Control": "no-store" };
  const fail = (status: number, error: string) =>
    NextResponse.json({ status: "error", error }, { status, headers });
  const fields = Object.fromEntries(params);
  const query = trackLookupSchema.safeParse(fields);
  if (!query.success || params.size !== Object.keys(fields).length)
    return fail(400, "Use one service track ID and an optional artist ID from the same service");
  try {
    const subject = await db.transaction(
      async tx => ((await hasStoryReviews(tx)) ? loadPlaybackSubject(tx, query.data) : null),
      {
        isolationLevel: "repeatable read",
        accessMode: "read only",
      },
    );
    if (!subject) return fail(503, "Catalog temporarily unavailable");
    const { match, artistIds, recordingId, releaseId } = subject;
    if (match === "conflict") return fail(409, "Conflicting catalog identity");
    const artistId = query.data.artist ? subject.selectedArtistId : artistIds[0];
    if (
      match === "unresolved" ||
      !artistId ||
      !artistIds.includes(artistId) ||
      (match === "artist" && !query.data.artist)
    )
      return fail(404, "No verified artist mapping");
    return NextResponse.json(
      {
        status: "ok",
        artistId,
        artists: artistIds.map(id => ({ id })),
        match,
        recordingId,
        releaseId,
      },
      { headers },
    );
  } catch {
    return fail(503, "Catalog temporarily unavailable");
  }
}
