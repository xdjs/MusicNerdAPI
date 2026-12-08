import { queueStoriesGenerate } from "@/lib/stories/queueStoriesGenerate";

/**
 * Claim build step 4: once the Lore and About are published, queue the artist's stories, so the
 * claimant finds them on their page (Sweetman, 2026-12-07). A live job is left alone.
 *
 * @param artistId - The artist.
 */
export async function queueClaimStories(artistId: string): Promise<void> {
  "use step";
  await queueStoriesGenerate(artistId);
}
