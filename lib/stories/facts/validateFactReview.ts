import { id } from "./packetSchemas";
import { NextResponse } from "next/server";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { filtersSchema, reviewInputSchema } from "./schemas";

function failure(status = 400) {
  return NextResponse.json(
    {
      status: "error",
      error:
        status === 413
          ? "Body too large"
          : status === 415
            ? "Expected application/json"
            : "Invalid review request",
    },
    { status, headers: { ...getCorsHeaders(), "Cache-Control": "private, no-store" } },
  );
}

/** Validate only the requested scope or the action. Authority comes from auth. */
export async function validateFactReview(request: Request, artistId: string) {
  const params = new URL(request.url).searchParams;
  if (!id.safeParse(artistId).success) return failure();
  if (params.has("artistId")) return failure();
  if (request.method === "GET") {
    if ([...params.keys()].some(key => params.getAll(key).length !== 1)) return failure();
    params.set("artistId", artistId);
    const parsed = filtersSchema.safeParse(Object.fromEntries(params));
    return parsed.success ? { method: "GET" as const, value: parsed.data } : failure();
  }
  if (request.method !== "POST" || params.size) return failure();
  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json"
  )
    return failure(415);
  try {
    const reader = request.body?.getReader();
    if (!reader) return failure();
    const buffer = new Uint8Array(8192);
    let bytes = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value.byteLength > buffer.length - bytes) {
          void reader.cancel().catch(() => undefined);
          return failure(413);
        }
        buffer.set(value, bytes);
        bytes += value.byteLength;
      }
    } finally {
      reader.releaseLock();
    }
    const value = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(buffer.subarray(0, bytes)),
    );
    if (!value || typeof value !== "object" || Array.isArray(value) || "artistId" in value)
      return failure();
    const parsed = reviewInputSchema.safeParse({ ...value, artistId });
    return parsed.success ? { method: "POST" as const, value: parsed.data } : failure();
  } catch {
    return failure();
  }
}
