import { isIP } from "node:net";
import { publicKnowledgeUrl } from "@/lib/knowledge/publicKnowledgeUrl";
import { normalizePublicUrl } from "@/lib/sources/normalizePublicUrl";
import { isSourceAccessGateUrl } from "@/lib/sources/isSourceAccessGateUrl";

/** A strict display policy. These strings are never fetched by the playback endpoint. */
export function isPlaybackUrl(value: string) {
  if (
    !value.startsWith("https://") ||
    value.length > 2048 ||
    /[\s\\]/.test(value) ||
    !normalizePublicUrl(value) ||
    !publicKnowledgeUrl(value) ||
    isSourceAccessGateUrl(value)
  )
    return false;
  const url = new URL(value);
  if (
    url.port ||
    url.hash ||
    isIP(url.hostname) ||
    /\.(?:internal|local|localhost|lan|home|onion)$/.test(url.hostname)
  )
    return false;
  for (const [key, item] of url.searchParams) {
    if (
      !["v", "t", "p", "page", "id", "i", "start", "list"].includes(key) ||
      !/^[\w.-]{1,100}$/.test(item)
    )
      return false;
  }
  return true;
}
