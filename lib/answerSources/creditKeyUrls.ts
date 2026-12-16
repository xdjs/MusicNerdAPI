import { creditedCollaborators } from "@/lib/credits/creditedCollaborators";
import type { CaptionExtraction } from "@/lib/credits/types";
import { shortCodeFromUrl } from "@/lib/questions/shortCodeFromUrl";
import { slug } from "@/lib/questions/slug";
import { unicodeSlug } from "@/lib/questions/unicodeSlug";

/**
 * The question keys an artist's caption credits can produce, each with the
 * post it came from. Keys are rebuilt the way they were made, never parsed, so
 * a link can only be a post that is stored.
 *
 * @param extraction - The stored credits and statements.
 * @returns Key and post url pairs; the first pair for a key is the right one.
 */
export function creditKeyUrls(extraction: CaptionExtraction): [string, string][] {
  return [
    ...extraction.statements.map((s): [string, string] => [
      `social_statement_${shortCodeFromUrl(s.url)}_${slug(s.topic)}`,
      s.url,
    ]),
    ...extraction.credits.map((c): [string, string] => [
      `social_same_post_${shortCodeFromUrl(c.url)}`,
      c.url,
    ]),
    ...creditedCollaborators(extraction).flatMap((c): [string, string][] => [
      [`social_partnership_${unicodeSlug(c.subject)}`, c.evidenceUrls[0]],
      [`social_credit_${unicodeSlug(c.subject)}`, c.evidenceUrls[0]],
    ]),
  ];
}
