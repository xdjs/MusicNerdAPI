import { searchArticles } from "./searchArticles";
import type { ChatDocuments, ChatDocumentRef } from "@/lib/chat/createChatDocuments";

/** Give the answer model bounded passages with the same numbers the client sees. */
export async function articleResults(
  artistId: string,
  query: string,
  docs: ChatDocuments,
  budget: { remainingTokens: number },
  names: string[] = [],
) {
  const articles: { n: number; title: string; passage: string }[] = [];
  const documents: (ChatDocumentRef & { n: number; units: number; shown: number })[] = [];
  if (budget.remainingTokens <= 0) return { articles, documents };
  const rows = await searchArticles(artistId, query, names).catch(() => {
    console.warn("[chat] Article search unavailable");
    return [];
  });
  for (const hit of rows) {
    const ref = {
      sourceKind: "article" as const,
      sourceId: hit.id,
      revision: hit.digest,
      url: hit.url,
      title: hit.title,
    };
    const tokens = Math.ceil(hit.passage.length / 4);
    if (tokens > budget.remainingTokens) continue;
    const old = docs
      .all()
      .find(
        d => d.ref.sourceKind === "article" && (d.ref.url === hit.url || d.ref.sourceId === hit.id),
      );
    if (
      old &&
      (old.ref.url !== ref.url ||
        old.ref.revision !== ref.revision ||
        old.ref.sourceId !== ref.sourceId)
    )
      continue;
    const n = docs.register(ref);
    budget.remainingTokens -= tokens;
    articles.push({ n, title: hit.title, passage: hit.passage });
    const registered = documents.find(d => d.n === n);
    if (registered) registered.shown++;
    else documents.push({ n, ...ref, units: hit.units, shown: 1 });
  }
  return { articles, documents };
}
