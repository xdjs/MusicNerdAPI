import { fetchOgPreview } from "@/lib/pages/fetchOgPreview";
import { copyStoryImage } from "./copyStoryImage";
import type { StoryCitation } from "./types";

/** Several passages can share a photo. Reuse the pending copy within a job,
 * including a failed lookup, and never fetch a PDF to look for HTML metadata. */
export function storyPagePhoto(
  page: StoryCitation,
  artistId: string,
  photos: Map<string, Promise<string | null>>,
): Promise<string | null> {
  if (!page.image && (page.origin?.locator || /\.pdf(?:[?#]|$)/i.test(page.url)))
    return Promise.resolve(null);
  const key = JSON.stringify([artistId, page.image ? "image" : "page", page.image ?? page.url]);
  const existing = photos.get(key);
  if (existing) return existing;
  const copy = page.image
    ? copyStoryImage(page.image, artistId)
    : fetchOgPreview(page.url).then(({ imageUrl }) =>
        imageUrl ? copyStoryImage(imageUrl, artistId) : null,
      );
  photos.set(key, copy);
  return copy;
}
