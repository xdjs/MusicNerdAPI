import { ENGLISH_STOPWORDS } from "@/lib/units/types";
import type { UIMessageChunk } from "ai";
import { z } from "zod";

const match = z.object({ n: z.number().int(), title: z.string(), passage: z.string() });

/** Only the answer model needs the original passage. Preserve public citation fields
 * for follow-up checks and share a single short excerpt per document per turn. */
export function publicArticleStream() {
  const seen = new Set<number>();
  const prompts = new Map<string, string[]>();
  return new TransformStream<UIMessageChunk, UIMessageChunk>({
    transform(chunk, out) {
      if (chunk.type === "tool-input-available" && chunk.toolName === "searchPassages") {
        const q = z.object({ query: z.string().max(300) }).safeParse(chunk.input);
        const words = q.success
          ? (q.data.query.toLowerCase().match(/[\p{L}\p{N}]{3,48}/gu) ?? [])
          : [];
        prompts.set(
          chunk.toolCallId,
          words.filter(w => !ENGLISH_STOPWORDS.has(w)).sort((a, b) => b.length - a.length),
        );
      }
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
            const words = passage.trim().split(/\s+/u);
            const lower = words.map(w => w.toLowerCase());
            const at =
              prompts
                .get(chunk.toolCallId)
                ?.map(w => lower.findIndex(term => term.includes(w)))
                .find(i => i >= 0) ?? 0;
            const start = Math.max(0, at - 5);
            const excerpt = words
              .slice(start, start + 18)
              .join(" ")
              .slice(0, 140);
            return [{ n, title, excerpt }];
          })
        : [];
      out.enqueue({ ...chunk, output: { ...metadata, articles: publicRows } });
    },
  });
}
