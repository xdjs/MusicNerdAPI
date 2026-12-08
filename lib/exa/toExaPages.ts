import { z } from "zod";
import type { ExaPage } from "@/lib/exa/types";

/** One Exa result we can use: it needs a URL and some text to be cited and checked. */
const resultSchema = z.object({
  url: z.string(),
  title: z.string().catch(""),
  text: z.string().refine(text => text.trim().length > 0),
  image: z
    .string()
    .regex(/^https?:\/\//)
    .transform(url => url.replace(/^http:/, "https:"))
    .nullable()
    .catch(null),
});

/**
 * Exa's `results` as pages. Each result is parsed on its own, so one bad result drops only
 * itself.
 *
 * @param body - Exa's parsed JSON response.
 * @returns The usable pages.
 */
export function toExaPages(body: unknown): ExaPage[] {
  const results = z.object({ results: z.array(z.unknown()) }).safeParse(body);
  if (!results.success) return [];
  return results.data.results.flatMap(result => {
    const page = resultSchema.safeParse(result);
    return page.success ? [page.data] : [];
  });
}
