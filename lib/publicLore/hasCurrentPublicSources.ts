import { z } from "zod";
import { publicKnowledgeUrl } from "@/lib/knowledge/publicKnowledgeUrl";
import { vaultSourceRevision } from "@/lib/lore/vaultSourceRevision";

const citation = z.object({
  kind: z.enum(["vault", "social", "interview"]),
  url: z
    .string()
    .refine(url => publicKnowledgeUrl(url) !== null)
    .nullable(),
  revision: z.string().optional(),
});

/**
 * Whether every source a Lore document cites can still be shown: its URL is
 * public, and a vault source matches saved, public evidence exactly.
 *
 * @param sources - The document's stored sources.
 * @param evidence - The artist's approved sources that aren't private.
 * @returns False when any source fails, or there are none.
 */
export function hasCurrentPublicSources(
  sources: unknown,
  evidence: Parameters<typeof vaultSourceRevision>[0][],
): boolean {
  const parsed = z.array(citation).min(1).safeParse(sources);
  if (!parsed.success) return false;
  return parsed.data.every(
    source =>
      source.kind !== "vault" ||
      (source.revision !== undefined &&
        evidence.some(
          current => current.url === source.url && vaultSourceRevision(current) === source.revision,
        )),
  );
}
