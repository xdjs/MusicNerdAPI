import type { ArtistRow, ExtractedArtistId } from "@/lib/artists/types";
import { db } from "@/lib/db/db";
import { ugcresearch } from "@/lib/db/schema";

/**
 * Files a submitted platform link as an unreviewed UGC row.
 *
 * @param artist - The artist row.
 * @param userId - The contributor.
 * @param url - The submitted URL.
 * @param extracted - The platform and id read from the URL.
 * @returns The new row.
 */
export async function insertLinkSubmission(
  artist: ArtistRow,
  userId: string,
  url: string,
  extracted: ExtractedArtistId,
) {
  const [submission] = await db
    .insert(ugcresearch)
    .values({
      ugcUrl: url,
      origin: "submission",
      siteName: extracted.siteName,
      siteUsername: extracted.id,
      artistId: artist.id,
      name: artist.name ?? "",
      userId,
      accepted: false,
    })
    .returning();
  return submission;
}
