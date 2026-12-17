import type { UIMessageChunk } from "ai";
import { z } from "zod";

const match = z.object({ n: z.number().int(), title: z.string(), passage: z.string() });

/** Only the answer model needs the original passage. Preserve public citation fields
 * for follow-up checks and share a single short excerpt per document per turn. */
export function publicArticleStream() {
  const seen = new Set<number>();
  return new TransformStream<UIMessageChunk, UIMessageChunk>({
    transform(chunk, out) {
      if (
        chunk.type !== "tool-output-available" ||
        !chunk.output ||
        typeof chunk.output !== "object" ||
        !("articles" in chunk.output)
      )
        return out.enqueue(chunk);
      const { articles, ...metadata } = chunk.output;
      const publicRows = Array.isArray(articles)
        ? articles.flatMap(value => {
            const hit = match.safeParse(value);
            if (!hit.success || seen.has(hit.data.n)) return [];
            const { n, title, passage } = hit.data;
            seen.add(n);
            const excerpt = passage.trim().split(/\s+/u).slice(0, 18).join(" ").slice(0, 140);
            return [{ n, title, excerpt }];
          })
        : [];
      out.enqueue({ ...chunk, output: { ...metadata, articles: publicRows } });
    },
  });
}
