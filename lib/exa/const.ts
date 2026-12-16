/** Exa's API (the search MNTV's nuggets use). The key is `EXA_API_KEY`. */
export const EXA_API_URL = "https://api.exa.ai";
/** Per request; a stories slice has room for a few of these. */
export const EXA_TIMEOUT_MS = 15_000;
/** Characters of page text kept per result, as MNTV's verifier reads. */
export const EXA_TEXT_CHARS = 10_000;
/** Social networks block crawlers and never verify; MNTV leaves them out too. */
export const EXA_EXCLUDED_DOMAINS = ["facebook.com", "instagram.com"];
