import { fetchOgPreview } from "@/lib/pages/fetchOgPreview";
import { copyStoryImage } from "./copyStoryImage";
import type { StoryCitation } from "./types";

/** Several passages can share a photo. Reuse the pending copy within a job,
 * including a failed lookup, and never fetch a PDF to look for HTML metadata.
 * A caption has no page photo: Instagram's media links expire and it is not ours to scrape. */
export function storyPagePhoto(
  page: StoryCitation,
  artistId: string,
  photos: Map<string, Promise<string | null>>,
): Promise<string | null> {
  const { instagram, locator } = page.origin ?? {};
  if (!page.image && (instagram || locator || /\.pdf(?:[?#]|$)/i.test(page.url)))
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
