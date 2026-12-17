import { NextResponse } from "next/server";
import { z } from "zod";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";

const LIMIT = "limit must be from 1 to 20000";
const OFFSET = "offset must be 0 or more";
const schema = z.object({
  limit: z.coerce.number(LIMIT).int(LIMIT).min(1, LIMIT).max(20_000, LIMIT).default(1000),
  offset: z.coerce.number(OFFSET).int(OFFSET).min(0, OFFSET).default(0),
});

/**
 * Validates the directory's paging parameters.
 *
 * @param params - The query string.
 * @returns The limit and offset, or a 400.
 */
export function validateDirectoryQuery(
  params: URLSearchParams,
): z.infer<typeof schema> | NextResponse {
  const parsed = schema.safeParse(Object.fromEntries(params));
  if (parsed.success) return parsed.data;
  return NextResponse.json(
    { status: "error", error: parsed.error.issues[0].message },
    { status: 400, headers: getCorsHeaders() },
  );
}
