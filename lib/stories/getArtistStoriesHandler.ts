import { readGroupedTitles } from "./read/readGroupedTitles";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getArtistById } from "@/lib/artists/getArtistById";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { readArtistStories } from "./readArtistStories";
import { readRecordingStories } from "./read/readRecordingStories";
import { validateStoriesQuery } from "./read/validateStoriesQuery";

/** Stories read. Reads never trigger generation. */
export async function getArtistStoriesHandler(request: Request, id: string): Promise<NextResponse> {
  const headers = { ...getCorsHeaders(), "Cache-Control": "no-store" };
  const fail = (status: number, error: string) =>
    NextResponse.json({ status: "error", error }, { status, headers });
  if (!z.string().uuid().safeParse(id).success) return fail(400, "artistId must be a UUID");
  const params = new URL(request.url).searchParams;
  const query = validateStoriesQuery(params);
  if (query instanceof NextResponse) return query;
  try {
    if (!(await getArtistById(id))) return fail(404, "Artist not found");
    if (query.recording) {
      const result = await readRecordingStories(id.toLowerCase(), query);
      if (result.match === "unavailable") return fail(503, "Recording catalog unavailable");
      if (result.match === "conflict") return fail(409, "Conflicting artist, recording or release");
      if (result.match === "unresolved") return fail(404, "Recording or release not found");
      return NextResponse.json({ status: "ok", ...result }, { headers });
    }
    if (query.groupBy) {
      const view = await readGroupedTitles(id.toLowerCase(), query);
      return NextResponse.json({ status: "ok", artistId: id, ...view }, { headers });
    }
    const target = { track: query.track, album: query.album };
    const filtered = Array.from(params.keys()).some(k => k !== "track" && k !== "album");
    const view = filtered
      ? await readArtistStories(id, target, query)
      : await readArtistStories(id, target);
    return NextResponse.json({ status: "ok", artistId: id, ...view }, { headers });
  } catch {
    return fail(500, "Stories are temporarily unavailable");
  }
}
