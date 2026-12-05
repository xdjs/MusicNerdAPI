import { NextResponse } from "next/server";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { queueSourceUnitSync } from "@/lib/vaultSources/queueSourceUnitSync";
import { setSourcePublication } from "@/lib/vaultSources/setSourcePublication";
import { validateSourcePublicationBody } from "@/lib/vaultSources/validateSourcePublicationBody";
import { validateSourcePublicationRequest } from "@/lib/vaultSources/validateSourcePublicationRequest";

/**
 * Handles PATCH /api/artist/{id}/knowledge/sources/{sourceId}/publication: an
 * admin decides whether an approved source is public, private or follows the
 * claim. A change queues a text-index sync after it commits.
 *
 * @param request - The request; an admin's Privy token and `{ publication, expectedUpdatedAt }`.
 * @param id - The artist id from the path.
 * @param sourceId - The source id from the path.
 * @returns 200 with `{ status, publication, updatedAt }`; 400, 401, 403, 404, 409 or 500.
 */
export async function patchSourcePublicationHandler(
  request: Request,
  id: string,
  sourceId: string,
): Promise<NextResponse> {
  const headers = getCorsHeaders();
  const fail = (status: number, error: string) =>
    NextResponse.json({ status: "error", error }, { status, headers });
  try {
    const auth = await validateSourcePublicationRequest(request, id, sourceId);
    if (auth instanceof NextResponse) return auth;
    const body = validateSourcePublicationBody(await request.json().catch(() => null));
    if (body instanceof NextResponse) return body;
    const result = await setSourcePublication({ ...auth, ...body });
    if (!result) return fail(409, "Source changed or is not approved. Reload and try again.");
    // After commit, never inside it: the sync reads the committed revision.
    if (result.changed) await queueSourceUnitSync(auth.artistId);
    const { publication, updatedAt } = result;
    return NextResponse.json({ status: "ok", publication, updatedAt }, { status: 200, headers });
  } catch (error) {
    console.error("[knowledge/sources] Could not update publication", error);
    return fail(500, "Failed to update publication");
  }
}
