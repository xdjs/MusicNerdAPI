import { sql } from "drizzle-orm";
import { findCaller } from "@/lib/analytics/findCaller";
import { db } from "@/lib/db/db";

/**
 * Records one API call in `api_requests` (xdjs/MusicNerdWeb#1724): which
 * endpoint and who called it. The path is kept without its query string.
 * Never throws: analytics must not break a request.
 *
 * @param request - The incoming request.
 * @returns Once the row is written, or the failure logged.
 */
export async function recordApiRequest(request: Request): Promise<void> {
  try {
    const { pathname } = new URL(request.url);
    const userId = await findCaller(request);
    await db.execute(sql`
      insert into api_requests (method, path, user_id)
      values (${request.method}, ${pathname}, ${userId}::uuid)`);
  } catch (e) {
    console.error("[analytics] couldn't record request:", (e as Error)?.message);
  }
}
