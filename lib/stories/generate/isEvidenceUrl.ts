import { NON_EVIDENCE_HOSTS } from "@/lib/stories/generate/const";

/**
 * Whether a URL can be evidence: http(s), and not a streaming or search host (MNTV's list).
 *
 * @param url - The cited URL.
 * @returns True when a page there can support a story.
 */
export function isEvidenceUrl(url: string): boolean {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase();
    return (
      (u.protocol === "https:" || u.protocol === "http:") &&
      !NON_EVIDENCE_HOSTS.some(h => host === h || host.endsWith(`.${h}`))
    );
  } catch {
    return false;
  }
}
