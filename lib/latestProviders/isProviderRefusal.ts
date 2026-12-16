import type { getLatestProviderFailure } from "./getLatestProviderFailure";

/**
 * Whether a failed check means the provider is refusing Music Nerd, rather than
 * that one artist's account could not be read.
 *
 * @param failure - The failure's labels.
 * @returns True for a rate limit, refused credentials or no token.
 */
export function isProviderRefusal(failure: ReturnType<typeof getLatestProviderFailure>): boolean {
  return failure.phase === "token" || [401, 403, 429].includes(failure.httpStatus ?? 0);
}
