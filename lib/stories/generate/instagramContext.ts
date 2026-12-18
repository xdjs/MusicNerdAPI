import type { StoryCitation } from "./types";

/** The one account context that selection, writing, checking and review all receive for a caption.
 * It states where the passage was posted and when, and claims nothing about who wrote it. */
export function instagramContext(page: Pick<StoryCitation, "origin">) {
  const post = page.origin?.instagram;
  if (!post) return undefined;
  return `Caption posted from the artist's own Instagram account @${post.handle} on ${post.postedAt.slice(0, 10)}.`;
}
