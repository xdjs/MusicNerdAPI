import { extractOgImage } from "@/lib/pages/extractOgImage";
import { fetchPublicBytes } from "@/lib/articleArchive/fetchPublicBytes";
import { extractPublicationDate } from "./extractPublicationDate";
import { extractVaultText } from "./extractVaultText";
import { isChallengeText } from "./isChallengeText";
import type { FetchedSource } from "./types";

/** The existing vault extraction remains bounded. Archive capture reads the whole article separately. */
export async function fetchSourceText(input: string, budgetMs: number): Promise<FetchedSource> {
  const file = await fetchPublicBytes(input, budgetMs, "source");
  const result = (
    status: FetchedSource["status"],
    extra: Partial<FetchedSource> = {},
  ): FetchedSource => ({
    status,
    capturedAt: new Date().toISOString(),
    httpStatus: file.httpStatus,
    truncated: false,
    ...extra,
  });
  if (file.status !== "ready") return result(file.status);
  let html: string;
  try {
    html = new TextDecoder(file.charset, { fatal: true }).decode(file.data);
  } catch {
    return result("unsupported");
  }
  try {
    const extracted = extractVaultText(html);
    if (!extracted.text) return result("empty");
    if (isChallengeText(extracted.text)) return result("blocked");
    return result("ready", {
      text: extracted.text,
      truncated: extracted.truncated,
      resolvedUrl: file.finalUrl,
      publishedAt: extractPublicationDate(html),
      ogImage: extractOgImage(html),
    });
  } catch {
    return result("unavailable");
  }
}
