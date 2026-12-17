import { VAULT_BUCKET } from "@/lib/storage/const";
import { removeObjects } from "@/lib/storage/removeObjects";

/**
 * Deletes the uploaded files of sources that were just deleted. The sources
 * are already gone, so a storage failure is logged with the keys left behind
 * rather than failing the request.
 *
 * @param artistId - The artist; only files in their own folder are deleted.
 * @param sources - The deleted sources.
 */
export async function removeSourceFiles(
  artistId: string,
  sources: { filePath: string | null }[],
): Promise<void> {
  const paths = sources.flatMap(({ filePath }) =>
    filePath?.startsWith(`${artistId}/`) ? [filePath] : [],
  );
  if (!paths.length) return;
  try {
    await removeObjects(VAULT_BUCKET, paths);
  } catch (error) {
    console.error("[removeSourceFiles] Files left in storage:", paths, error);
  }
}
