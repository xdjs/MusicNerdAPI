/** A mononym can be the surname of a different musician. Reject a profile
 * whose heading AND address identify that longer name. A mention within
 * an article or the surname alone is insufficient to veto a source. */
export function otherArtistProfile(artist: string, title: string, url: string): boolean {
  const target = artist.normalize("NFC").trim().toLowerCase();
  if (!/^\p{L}+$/u.test(target)) return false;
  const heading = title
    .normalize("NFC")
    .trim()
    .replace(/^(?:bio(?:graphy)?|profile|interview)\s*[-–—:|]\s*/iu, "");
  const subject = /^(\p{Lu}[\p{L}’'-]+)\s+(\p{Lu}\p{L}+)(.*)$/u.exec(heading);
  if (!subject || subject[2].toLowerCase() !== target) return false;
  // A biographical heading, not an incidental credit in the middle of a title.
  if (!/^(?:$|[:|–—]|-\s|,\s*(?:bio|interview)\b|interview\b)/iu.test(subject[3].trimStart()))
    return false;
  const first = subject[1].toLowerCase();
  // Editorial introductions and role labels are not given names.
  if (
    /^(?:about|artist|band|behind|discover|dj|hearing|inside|interview|introducing|mc|meet|musician|on|producer|rapper|remembering|singer|the|with)$/.test(
      first,
    )
  )
    return false;

  try {
    const parsed = new URL(url);
    if (!["https:", "http:"].includes(parsed.protocol)) return false;
    const path = decodeURIComponent(parsed.pathname).normalize("NFC").toLowerCase();
    const parts = path.split(/[^\p{L}\p{N}’']+/u);
    return (
      parsed.hostname.split(".").includes(first + target) ||
      parts.some((part, i) => part === first && parts[i + 1] === target)
    );
  } catch {
    return false;
  }
}
