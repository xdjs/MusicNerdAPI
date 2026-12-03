import { fetchLinkPreview } from "@/lib/pages/fetchLinkPreview";
import { inferTypeFromUrl } from "@/lib/sources/inferTypeFromUrl";
import { insertVaultSource } from "@/lib/vault/insertVaultSource";
import type { VaultSource } from "@/lib/vault/types";

/**
 * Saves a web page an editor added as a pending source, titled from its link
 * preview. A trusted editor's source is approved at once; the save fails if the
 * claim changed since `claimId` was read.
 *
 * @param artistId - The artist.
 * @param url - The canonical page URL.
 * @param userId - The editor.
 * @param claimId - The claim generation read before the save.
 * @returns The saved source, or undefined when the artist already has it.
 */
export async function insertEditorVaultSource(
  artistId: string,
  url: string,
  userId: string,
  claimId: string | null,
): Promise<VaultSource | undefined> {
  const preview = await fetchLinkPreview(url);
  return insertVaultSource(
    {
      artistId,
      url,
      title: preview.title ?? `Source from ${new URL(url).hostname.replace(/^www\./, "")}`,
      ogImage: preview.imageUrl,
      type: inferTypeFromUrl(url),
      status: "pending",
    },
    { userId, trigger: "editor_source", approveIfTrusted: true },
    { userId, expectedClaimId: claimId },
  );
}
