import { NextResponse } from "next/server";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { readQuerySchema } from "./schemas";

/** Reject ambiguous identities and repeated fields before looking up any artist. */
export function validateStoriesQuery(query: URLSearchParams) {
  const entries = Object.fromEntries(query);
  const result = readQuerySchema.safeParse(entries);
  if (result.success && query.size === Object.keys(entries).length) return result.data;
  const error =
    entries.track?.length > 200 || entries.album?.length > 200
      ? "track and album must be at most 200 characters"
      : "Invalid Stories query. Supply one identity and each field once.";
  return NextResponse.json(
    { status: "error", error },
    {
      status: 400,
      headers: { ...getCorsHeaders(), "Cache-Control": "no-store" },
    },
  );
}
