import { COUNTERPART_REQUEST_TIMEOUT_MS } from "@/lib/musicbrainz/const";

/**
 * How long the next MusicBrainz request may take: the per-request cap, or
 * what is left of the counterpart lookup's budget if that is shorter.
 *
 * @param deadline - When the lookup's budget runs out (epoch ms).
 * @returns The timeout in ms, at least 1.
 */
export function counterpartTimeout(deadline: number): number {
  return Math.max(1, Math.min(COUNTERPART_REQUEST_TIMEOUT_MS, deadline - Date.now()));
}
