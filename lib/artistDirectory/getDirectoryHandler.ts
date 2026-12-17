import { NextResponse } from "next/server";
import { listDirectory } from "@/lib/artistDirectory/listDirectory";
import { validateDirectoryQuery } from "@/lib/artistDirectory/validateDirectoryQuery";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";

/**
 * Handles GET /api/artists/directory (public).
 *
 * @param request - The GET request.
 * @returns 200 `{ status, total, artists }`; 400 or 503.
 */
export async function getDirectoryHandler(request: Request): Promise<NextResponse> {
  const headers = getCorsHeaders();
  const query = validateDirectoryQuery(new URL(request.url).searchParams);
  if (query instanceof NextResponse) return query;
  try {
    const page = await listDirectory(query.limit, query.offset);
    return NextResponse.json({ status: "ok", ...page }, { headers });
  } catch (error) {
    console.error("[artists/directory] Could not list artists", error);
    return NextResponse.json(
      { status: "error", error: "Artists are temporarily unavailable" },
      { status: 503, headers },
    );
  }
}
