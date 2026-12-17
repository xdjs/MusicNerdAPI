import { z } from "zod";
import { getArtistById } from "@/lib/artists/getArtistById";
import { renderKnowledgeMarkdown } from "@/lib/knowledgeExport/renderKnowledgeMarkdown";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { getPublicArtistDoc } from "@/lib/publicLore/getPublicArtistDoc";

/**
 * Handles GET /api/artist/{id}/llms.txt (public): the artist's Lore document
 * with its numbered sources. Never cached, since a claim or a source can be
 * made private at any time.
 *
 * @param id - The artist id from the path.
 * @returns 200 Markdown; 404 or 503 plain text.
 */
export async function getArtistLlmsTextHandler(id: string): Promise<Response> {
  const headers = { ...getCorsHeaders(), "Cache-Control": "private, no-store" };
  const text = (body: string, status: number) =>
    new Response(`${body}\n`, {
      status,
      headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" },
    });
  if (!z.string().uuid().safeParse(id).success) return text("Not found", 404);
  try {
    const [artist, doc] = await Promise.all([getArtistById(id), getPublicArtistDoc(id)]);
    if (!artist || !doc) return text("Not found", 404);
    const { content, sources, updatedAt } = doc;
    const count = `${sources.length} source${sources.length === 1 ? "" : "s"}`;
    const updated = updatedAt ? `, last updated ${updatedAt.slice(0, 10)}` : "";
    const header = `> Compiled by Music Nerd from ${count}${updated}.`;
    const name = artist.name ?? "Unknown Artist";
    return new Response(renderKnowledgeMarkdown({ name, content, sources, header }), {
      headers: { ...headers, "Content-Type": "text/markdown; charset=utf-8" },
    });
  } catch (error) {
    console.error("[artist/llms.txt] Could not read the document", error);
    return text("Temporarily unavailable", 503);
  }
}
