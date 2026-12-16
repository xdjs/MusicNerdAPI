import { NextResponse } from "next/server";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { storyTargetSchema } from "./storyTargetSchema";

/** Grouped clients opt into strict fields. Preserve the first title and ignore extra fields on legacy reads. */
export function validateStoriesQuery(query: URLSearchParams) {
  const invalid = (error: string) =>
    NextResponse.json(
      { status: "error", error },
      { status: 400, headers: { ...getCorsHeaders(), "Cache-Control": "no-store" } },
    );
  const grouped = query.has("groupBy");
  if (grouped && (query.get("groupBy") !== "scope" || query.size !== new Set(query.keys()).size)) {
    return invalid("Send groupBy=scope once with optional track and album titles.");
  }
  const titles = grouped
    ? Object.fromEntries(query)
    : {
        track: query.get("track") ?? undefined,
        album: query.get("album") ?? undefined,
      };
  if ("groupBy" in titles) delete titles.groupBy;
  if (Object.values(titles).some(value => value?.includes("\0"))) return invalid("Invalid title.");
  const target = storyTargetSchema.safeParse(titles);
  if (!target.success)
    return invalid(
      grouped
        ? "Send only track and album titles of at most 200 characters with groupBy=scope."
        : "track and album must be at most 200 characters",
    );
  return { target: target.data, grouped };
}
