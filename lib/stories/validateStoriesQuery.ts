import { NextResponse } from "next/server";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { storyTargetSchema } from "./storyTargetSchema";

/** Use the first value for each title and ignore unrelated query parameters. */
export function validateStoriesQuery(query: URLSearchParams) {
  const invalid = (error: string) =>
    NextResponse.json(
      { status: "error", error },
      { status: 400, headers: { ...getCorsHeaders(), "Cache-Control": "no-store" } },
    );
  const titles = {
    track: query.get("track") ?? undefined,
    album: query.get("album") ?? undefined,
  };
  if (Object.values(titles).some(value => value?.includes("\0"))) return invalid("Invalid title.");
  const target = storyTargetSchema.safeParse(titles);
  if (!target.success) return invalid("track and album must be at most 200 characters");
  return { target: target.data };
}
