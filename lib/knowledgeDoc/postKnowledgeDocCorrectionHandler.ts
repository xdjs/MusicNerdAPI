import { NextResponse } from "next/server";
import { validateArtistWriteRequest } from "@/lib/auth/validateArtistWriteRequest";
import { refreshLoreAfterCorrection } from "@/lib/knowledgeDoc/refreshLoreAfterCorrection";
import { upsertDocCorrection } from "@/lib/knowledgeDoc/upsertDocCorrection";
import { validateKnowledgeDocCorrectionBody } from "@/lib/knowledgeDoc/validateKnowledgeDocCorrectionBody";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { OwnershipChangedError } from "@/lib/research/OwnershipChangedError";

/**
 * Handles POST /api/artist/{id}/knowledge-doc/corrections: the claimant or an
 * admin marks a Lore claim wrong or replaces it with their wording. The
 * document text is not edited: the correction is stored beside it and applied
 * on every rebuild, and a rebuild is queued so the artist sees it take effect.
 *
 * @param request - The request; a claimant or admin Privy token and `{ claim, kind, correction? }`.
 * @param id - The artist id from the path.
 * @returns 200 with `{ status: "ok" }`; 400, 401, 403 or 500 with `{ status, error }`.
 */
export async function postKnowledgeDocCorrectionHandler(request: Request, id: string) {
  const headers = getCorsHeaders();
  const error = (message: string, status: number) =>
    NextResponse.json({ status: "error", error: message }, { status, headers });
  try {
    const auth = await validateArtistWriteRequest(request, id);
    if (auth instanceof NextResponse) return auth;
    const body = validateKnowledgeDocCorrectionBody(await request.json().catch(() => null));
    if (body instanceof NextResponse) return body;
    await upsertDocCorrection(auth.artistId, body.claim, body.kind, body.correction, auth);
    await refreshLoreAfterCorrection(auth.artistId, auth.expectedClaimId, auth.userId);
    return NextResponse.json({ status: "ok" }, { headers });
  } catch (e) {
    if (e instanceof OwnershipChangedError) return error(e.message, 403);
    console.error("[knowledge-doc/corrections] Save failed", e);
    return error("Failed to save your correction", 500);
  }
}
