import sharp from "sharp";

/** Below this average brightness (of 255) an image reads as a black screen behind a story. */
const DARK = 28;
/** Below this spread in every channel an image is one flat colour, not a photo. */
const FLAT = 10;
/** No page photo needs more pixels; a small file can declare far more than it holds. */
const MAX_PIXELS = 40_000_000;

/**
 * Whether an image is nearly black or one flat colour: a site's share image is sometimes a dark
 * card with its name on it, which shows as a black screen behind a story. An image that cannot
 * be read, or that declares more pixels than a photo needs, is never decoded in full and is left
 * to the other checks.
 *
 * @param body - The image file.
 * @returns True to skip it.
 */
export async function isBlankImage(body: Buffer): Promise<boolean> {
  try {
    const { channels } = await sharp(body, { limitInputPixels: MAX_PIXELS, animated: false })
      .removeAlpha()
      .stats();
    const brightness = channels.reduce((sum, c) => sum + c.mean, 0) / channels.length;
    return brightness < DARK || channels.every(c => c.stdev < FLAT);
  } catch {
    return false;
  }
}
