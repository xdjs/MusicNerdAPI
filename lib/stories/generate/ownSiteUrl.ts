/**
 * Whether a URL is one of Music Nerd's own pages. A search can return an artist's profile
 * here, which repeats their posts and bio: it is never evidence for a story about them.
 *
 * @param url - A search result's URL.
 * @returns True for musicnerd.net and its subdomains; false for anything else or unreadable.
 */
export function ownSiteUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === "musicnerd.net" || host.endsWith(".musicnerd.net");
  } catch {
    return false;
  }
}
