import { createHash } from "node:crypto";
import { articleMarkup } from "./articleMarkup";
import { articleDetails } from "./articleDetails";
import { fetchPublicBytes } from "./fetchPublicBytes";
import { extractVaultText } from "@/lib/sourceExtraction/extractVaultText";
import { isChallengeText } from "@/lib/sourceExtraction/isChallengeText";
import { extractPublicationDate } from "@/lib/sourceExtraction/extractPublicationDate";

/** A search provider's prefix is never an article. Only parse a complete public response. */
export async function fetchArticle(url: string, ms: number) {
  const file = await fetchPublicBytes(url, ms, "article");
  if (file.status !== "ready") return { status: file.status };
  try {
    const html = new TextDecoder(file.charset, { fatal: true }).decode(file.data);
    const cleaned = articleMarkup(html);
    const { text: body } = extractVaultText(cleaned.html, Infinity);
    if (
      isChallengeText(body) ||
      /["']isAccessibleForFree["']\s*:\s*["']?false|(?:subscribe|sign in|log in) to (?:keep|continue) reading|subscribe to read (?:the|this) (?:full )?article/i.test(
        html,
      )
    )
      return { status: "blocked" as const };
    if (body.length < 200) return { status: "empty" as const };
    const meta = articleDetails(cleaned.html, file.finalUrl);
    const legacyDigest = createHash("sha256").update(extractVaultText(html).text).digest("hex");
    return {
      legacyDigest,
      status: "ready" as const,
      body,
      finalUrl: file.finalUrl,
      publishedAt: extractPublicationDate(html),
      ...meta,
      byline: meta.byline || cleaned.byline,
      images: meta.images.map(i =>
        i.cover && !i.credit ? { ...i, credit: cleaned.leadCredit } : i,
      ),
    };
  } catch {
    return { status: "unsupported" as const };
  }
}
