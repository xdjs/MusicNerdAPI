import { z } from "zod";
import { readArtistPage } from "@/lib/artistPage/readArtistPage";
import { getArtistById } from "@/lib/artists/getArtistById";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";

/**
 * Handles GET /api/artist/{id} (public). Any failed read is a 503, so a page
 * never shows a claimed artist as unclaimed or drops their links.
 *
 * @param id - The artist id from the path.
 * @returns 200 with the artist's public page; 400, 404 or 503.
 */
export async function getArtistHandler(id: string): Promise<Response> {
  const headers = { ...getCorsHeaders(), "Cache-Control": "no-store" };
  const fail = (status: number, error: string) =>
    Response.json({ status: "error", error }, { status, headers });
  if (!z.string().uuid().safeParse(id).success) return fail(400, "Invalid artist ID");
  try {
    const artist = await getArtistById(id);
    if (!artist) return fail(404, "Artist not found");
    return Response.json({ status: "ok", ...(await readArtistPage(artist)) }, { headers });
  } catch (error) {
    console.error("[artist] Could not read artist", error);
    return fail(503, "Artist is temporarily unavailable");
  }
}
