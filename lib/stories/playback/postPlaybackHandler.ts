import { NextResponse } from "next/server";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { readPlayback } from "./readPlayback";
import { validatePlaybackBody } from "./validatePlaybackBody";

/** A public, bounded selection from reviewed inventory. Never enqueue an empty read. */
export async function postPlaybackHandler(request: Request) {
  const input = await validatePlaybackBody(request);
  if (input instanceof NextResponse) return input;
  const headers = { ...getCorsHeaders(), "Cache-Control": "no-store" };
  try {
    const result = await readPlayback(input);
    return NextResponse.json({ status: "ok", ...result }, { headers });
  } catch {
    return NextResponse.json(
      { status: "error", error: "Playback stories unavailable" },
      { status: 503, headers },
    );
  }
}
