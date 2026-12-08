/** Parts of an image URL that mark it as a logo, icon or placeholder (MNTV's isGarbageImage). */
const JUNK = [
  ".pdf",
  ".djvu",
  ".svg",
  "flag_of_",
  "coat_of_",
  "map_of_",
  "no-image",
  "no_image",
  "placeholder",
  "icon",
  "logo",
  "symbol",
  "question_mark",
  "blank",
  "dummy",
  "spacer",
  "1x1",
  "revslider",
  "/plugins/",
  "2a96cbd8b46e442fc41c2b86b821562f",
  "big_cover-",
];

/**
 * Whether a page's image is a logo, icon or placeholder rather than a photo. A site's share
 * image is often its logo; a story with no photo beats one with a publisher's logo.
 *
 * @param url - The image URL.
 * @returns True to skip it.
 */
export function isJunkImageUrl(url: string): boolean {
  const lower = url.toLowerCase();
  return JUNK.some(part => lower.includes(part));
}
