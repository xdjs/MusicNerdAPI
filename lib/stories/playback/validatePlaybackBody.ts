import { NextResponse } from "next/server";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { playbackSchema } from "./schemas";
import type { PlaybackRequest } from "./types";

function failure(status: number, error: string) {
  return NextResponse.json(
    { status: "error", error },
    { status, headers: { ...getCorsHeaders(), "Cache-Control": "no-store" } },
  );
}

/** Limit bytes as they arrive, even without a Content-Length header. */
export async function validatePlaybackBody(
  request: Request,
): Promise<PlaybackRequest | NextResponse> {
  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json"
  )
    return failure(415, "Expected application/json");
  const invalid = () => failure(400, "Invalid playback request");
  try {
    const reader = request.body?.getReader();
    if (!reader) return invalid();
    const buffer = new Uint8Array(8192);
    let offset = 0;
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value.byteLength > buffer.length - offset) {
          void reader.cancel().catch(() => undefined);
          return failure(413, "Playback request too large");
        }
        buffer.set(value, offset);
        offset += value.byteLength;
      }
    } finally {
      reader.releaseLock();
    }
    const result = playbackSchema.safeParse(
      JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(buffer.subarray(0, offset))),
    );
    return result.success ? result.data : invalid();
  } catch {
    return invalid();
  }
}
