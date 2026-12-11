import { NextResponse } from "next/server";
import { z } from "zod";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";

const schema = z.strictObject({ requestId: z.uuid() });

/**
 * The `{ requestId }` of an editor source search, from a body or a query.
 *
 * @param input - The parsed body, or `{ requestId }` from the query string.
 * @returns The requestId, or a 400 response.
 */
export function parseRequestId(input: unknown): string | NextResponse {
  const parsed = schema.safeParse(input);
  if (parsed.success) return parsed.data.requestId;
  return NextResponse.json(
    { status: "error", error: "requestId must be a UUID" },
    { status: 400, headers: getCorsHeaders() },
  );
}
