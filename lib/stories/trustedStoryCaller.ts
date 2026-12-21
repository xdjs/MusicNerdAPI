import { getBearerToken } from "@/lib/auth/getBearerToken";

/**
 * Whether a request comes from one of Music Nerd's own servers that checks a song before
 * asking for it: `STORIES_TRUSTED_CALLERS` lists the user IDs their API keys act as, comma
 * separated (MNTV's relay, which confirms the track, its title and its artist with its own
 * Spotify application). Only the key is trusted: the same person signed in with a token is
 * checked like anyone else, and an unset list trusts nobody.
 *
 * @param request - The incoming request.
 * @param userId - The authenticated caller.
 * @returns True when the caller's own check of a song stands in for the API's.
 */
export function trustedStoryCaller(request: Request, userId: string): boolean {
  if (getBearerToken(request)) return false;
  return (process.env.STORIES_TRUSTED_CALLERS ?? "")
    .split(",")
    .map(id => id.trim().toLowerCase())
    .filter(Boolean)
    .includes(userId.toLowerCase());
}
