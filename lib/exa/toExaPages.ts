import type { ExaPage } from "@/lib/exa/types";

/**
 * Exa's `results` as pages. A result without a URL or text is dropped: it can be neither
 * cited nor checked.
 *
 * @param body - Exa's parsed JSON response.
 * @returns The usable pages.
 */
export function toExaPages(body: unknown): ExaPage[] {
  const results = (body as { results?: unknown })?.results;
  if (!Array.isArray(results)) return [];
  return results.flatMap(raw => {
    const r = raw as Record<string, unknown>;
    if (typeof r.url !== "string" || typeof r.text !== "string" || !r.text.trim()) return [];
    return [
      {
        url: r.url,
        title: typeof r.title === "string" ? r.title : "",
        text: r.text,
        image: typeof r.image === "string" && r.image.startsWith("https://") ? r.image : null,
      },
    ];
  });
}
