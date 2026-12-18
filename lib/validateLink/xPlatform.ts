import type { ValidatedPlatform } from "@/lib/validateLink/const";

/** X/Twitter: a missing account answers 404, so no not-found phrases are needed. */
export const X_PLATFORM: ValidatedPlatform = {
  name: "x",
  regex: /^https?:\/\/(www\.|mobile\.)?(x|twitter)\.com\/[A-Za-z0-9_]{1,15}(?:[\/?#].*)?$/i,
  errorPhrases: [],
};
