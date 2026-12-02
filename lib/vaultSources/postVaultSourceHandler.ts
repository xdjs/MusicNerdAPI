import { NextResponse } from "next/server";
import { validateArtistEditRequest } from "@/lib/auth/validateArtistEditRequest";
import { validateLoreSuggestionBody } from "@/lib/loreSuggestions/validateLoreSuggestionBody";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { enrichVaultSource } from "@/lib/onboarding/enrichVaultSource";
import { getLoreClaimGeneration } from "@/lib/ownership/getLoreClaimGeneration";
import { OwnershipChangedError } from "@/lib/research/OwnershipChangedError";
import { canonicalizeLoreUrl } from "@/lib/sources/canonicalizeLoreUrl";
import { getVaultSourceUrlsByArtistId } from "@/lib/vault/getVaultSourceUrlsByArtistId";
import { insertEditorVaultSource } from "@/lib/vaultSources/insertEditorVaultSource";
import { queueApprovedSourceRefresh } from "@/lib/vaultSources/queueApprovedSourceRefresh";

/**
 * Handles POST /api/artist/{id}/knowledge/sources: the artist's claimant or an
 * admin adds a web page as a source. It is approved at once for an admin or a
 * whitelisted contributor, which queues a Lore refresh; otherwise it waits for review.
 *
 * @param request - The request; a claimant or admin Privy token and `{ url }`.
 * @param id - The artist id from the path.
 * @returns 201 with `{ status, source, warning? }`; 400, 401, 403, 409 or 500.
 */
export async function postVaultSourceHandler(request: Request, id: string): Promise<NextResponse> {
  const headers = getCorsHeaders();
  const fail = (status: number, error: string) =>
    NextResponse.json({ status: "error", error }, { status, headers });
  try {
    const auth = await validateArtistEditRequest(request, id);
    if (auth instanceof NextResponse) return auth;
    const { artistId, userId } = auth;
    const input = validateLoreSuggestionBody(await request.json().catch(() => null));
    if (input instanceof NextResponse) return input;
    const { url } = input;
    const claimId = await getLoreClaimGeneration(artistId);

    const existing = await getVaultSourceUrlsByArtistId(artistId);
    if (existing.some(sourceUrl => canonicalizeLoreUrl(sourceUrl) === url))
      return fail(409, "This source has already been added");

    const source = await insertEditorVaultSource(artistId, url, userId, claimId);
    if (!source) return fail(409, "This source has already been added");

    // Podcast episodes need their identity for grouping; nothing else waits.
    await enrichVaultSource(source.id, url, { keepTitle: false });

    const warning = await queueApprovedSourceRefresh(source, claimId, userId);
    return NextResponse.json({ status: "ok", source, warning }, { status: 201, headers });
  } catch (error) {
    console.error("[knowledge/sources] Could not add source", error);
    if (error instanceof OwnershipChangedError) return fail(403, error.message);
    return fail(500, "Failed to add source");
  }
}
