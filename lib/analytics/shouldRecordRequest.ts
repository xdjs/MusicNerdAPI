/**
 * Whether a call counts for API analytics. CORS preflights aren't calls, and
 * the scheduler's per-minute `GET /api/research/advance` is the API calling
 * itself, not usage (Sweetman, 2026-12-10).
 *
 * @param request - The incoming request.
 * @returns `false` for a preflight or the scheduler, otherwise `true`.
 */
export function shouldRecordRequest(request: Request): boolean {
  if (request.method === "OPTIONS") return false;
  const { pathname } = new URL(request.url);
  return !(request.method === "GET" && pathname === "/api/research/advance");
}
