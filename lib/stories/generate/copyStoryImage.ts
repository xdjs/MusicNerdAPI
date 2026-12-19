import { createHash } from "node:crypto";
import {
  STORY_IMAGE_MAX_BYTES,
  STORY_IMAGE_MIN_BYTES,
  STORY_IMAGE_PREFIX,
  STORY_IMAGE_TIMEOUT_MS,
} from "@/lib/stories/generate/const";
import { isBlankImage } from "@/lib/stories/generate/isBlankImage";
import { isJunkImageUrl } from "@/lib/stories/generate/isJunkImageUrl";
import { VAULT_BUCKET } from "@/lib/storage/const";
import { getPublicUrl } from "@/lib/storage/getPublicUrl";
import { uploadStorageObject } from "@/lib/storage/uploadStorageObject";

const TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

/**
 * Copies a page's photo into our storage, so a story never hotlinks someone else's server
 * (Sweetman, 2026-12-07). A logo or icon, a nearly black or flat image, anything that isn't a
 * real photo, or a failure is no photo.
 *
 * @param url - The page's image.
 * @param artistId - The artist the story is about.
 * @returns Our public URL for the copy, or null.
 */
export async function copyStoryImage(url: string, artistId: string): Promise<string | null> {
  if (isJunkImageUrl(url)) return null;
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(STORY_IMAGE_TIMEOUT_MS),
      redirect: "follow",
    });
    const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (!res.ok || !TYPES[type]) return null;
    const body = Buffer.from(await res.arrayBuffer());
    if (body.length < STORY_IMAGE_MIN_BYTES || body.length > STORY_IMAGE_MAX_BYTES) return null;
    if (await isBlankImage(body)) return null;
    const name = createHash("sha256").update(url).digest("hex").slice(0, 24);
    const path = `${STORY_IMAGE_PREFIX}/${artistId}/${name}.${TYPES[type]}`;
    await uploadStorageObject(VAULT_BUCKET, path, body, {
      contentType: type,
      upsert: true,
      cacheControl: "31536000",
    });
    return getPublicUrl(VAULT_BUCKET, path);
  } catch {
    return null;
  }
}
