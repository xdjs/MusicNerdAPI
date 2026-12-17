import { isIP } from "node:net";
import { publicKnowledgeUrl } from "@/lib/knowledge/publicKnowledgeUrl";
import { isEvidenceUrl } from "@/lib/stories/generate/isEvidenceUrl";
import { isPublicAddress } from "@/lib/sourceExtraction/isPublicAddress";

/** Only page URLs. The fetcher also checks DNS and each redirect. */
export function archiveUrl(input: string, kind: "article" | "image" = "article") {
  if (!publicKnowledgeUrl(input) || !isEvidenceUrl(input)) return null;
  const u = new URL(input);
  const host = u.hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (
    u.port ||
    !host.includes(".") ||
    (isIP(host) && !isPublicAddress(host)) ||
    /(^|\.)(local|localhost|internal|supabase\.co|youtube\.com|youtu\.be|tiktok\.com|twitter\.com|x\.com|instagram\.com|facebook\.com|threads\.net|soundcloud\.com|deezer\.com)$/i.test(
      host,
    ) ||
    /\/storage\/v1\/object\//i.test(u.pathname) ||
    (kind === "article" &&
      /\.(pdf|jpg|jpeg|png|webp|gif|svg|mp[34]|zip|xml|rss|docx?)(?:$|\/)/i.test(u.pathname)) ||
    [...u.searchParams.keys()].some(k =>
      /^(key|sig|code|auth|access|jwt|session|password|expires|policy|x-amz-.+|x-goog-.+)$/i.test(
        k,
      ),
    )
  )
    return null;
  u.hash = "";
  return Buffer.byteLength(u.href) <= (kind === "image" ? 3000 : 2000) ? u.href : null;
}
