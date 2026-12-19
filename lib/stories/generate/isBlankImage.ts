import sharp from "sharp";

/** Below this average brightness (of 255) an image reads as a black screen behind a story. */
const DARK = 28;
/** Below this spread in every channel an image is one flat colour, not a photo. */
const FLAT = 10;

/**
 * Whether an image is nearly black or one flat colour: a site's share image is sometimes a dark
 * card with its name on it, which shows as a black screen behind a story. An image that cannot
 * be read is left to the other checks.
 *
 * @param body - The image file.
 * @returns True to skip it.
 */
export async function isBlankImage(body: Buffer): Promise<boolean> {
  try {
    const { channels } = await sharp(body).removeAlpha().stats();
    const brightness = channels.reduce((sum, c) => sum + c.mean, 0) / channels.length;
    return brightness < DARK || channels.every(c => c.stdev < FLAT);
  } catch {
    return false;
  }
}
