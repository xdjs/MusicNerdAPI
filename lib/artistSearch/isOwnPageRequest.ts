const OWN_HOST =
  /^(?:(?:www|staging)\.)?musicnerd\.net$|^music-nerd-[a-z0-9-]+-musicnerd\.vercel\.app$|^localhost$|^127\.0\.0\.1$/;

/**
 * Whether a request comes from one of Music Nerd's own pages (musicnerd.net,
 * staging, a web preview or local development), going by its `Origin`. Only
 * those pages review Deezer results before adding them; every other caller
 * is an API client.
 *
 * @param request - The incoming request.
 * @returns True for Music Nerd's own pages.
 */
export function isOwnPageRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin || !URL.canParse(origin)) return false;
  return OWN_HOST.test(new URL(origin).hostname);
}
