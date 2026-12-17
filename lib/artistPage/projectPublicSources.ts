import { isDestinationSource } from "@/lib/links/isDestinationSource";
import { normalizePublicUrl } from "@/lib/sources/normalizePublicUrl";
import type { VaultSource } from "@/lib/vault/types";

/**
 * The approved sources anyone may see, without their saved text. A source that
 * isn't public yet but is one of the artist's own links (a website or music
 * profile) is kept as a bare link.
 *
 * @param approved - The artist's approved sources.
 * @param publicIds - The sources that may be shown in full.
 * @returns The public sources, in the same order.
 */
export function projectPublicSources(
  approved: VaultSource[],
  publicIds: ReadonlySet<string>,
): VaultSource[] {
  return approved.flatMap(source => {
    if (publicIds.has(source.id)) return [{ ...source, extractedText: null }];
    const url = normalizePublicUrl(source.url);
    if (
      source.publication !== "inherit" ||
      source.filePath ||
      !url ||
      !isDestinationSource(source, approved)
    )
      return [];
    return [
      {
        ...source,
        title: new URL(url).hostname,
        snippet: null,
        extractedText: null,
        fileName: null,
        filePath: null,
        fileSize: null,
        contentType: null,
        ogImage: null,
        podcastShowTitle: null,
        podcastEpisodeTitle: null,
      },
    ];
  });
}
