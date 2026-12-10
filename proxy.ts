import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { recordApiRequest } from "@/lib/analytics/recordApiRequest";

/**
 * Records every API and MCP call for analytics, after the response is sent,
 * so it adds no latency. CORS preflights aren't calls and aren't recorded.
 *
 * @param request - The incoming request.
 * @param event - Keeps the invocation alive until the row is written.
 * @returns The request, passed through unchanged.
 */
export function proxy(request: NextRequest, event: NextFetchEvent) {
  if (request.method !== "OPTIONS") event.waitUntil(recordApiRequest(request));
  return NextResponse.next();
}

export const config = { matcher: ["/api/:path*", "/mcp/:path*", "/mcp"] };
