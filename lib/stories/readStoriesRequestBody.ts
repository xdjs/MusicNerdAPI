import { z } from "zod";
import { readStoryTargetBody } from "@/lib/stories/readStoryTargetBody";
import { storiesThenSchema } from "@/lib/stories/schemas";

type Body = NonNullable<Awaited<ReturnType<typeof readStoryTargetBody>>>;

/**
 * The optional body of a stories request: what `readStoryTargetBody` reads for the existing
 * generate route, validated by it unchanged, plus `then`. `then: "artist"` beside a song asks
 * for the song first and the artist after.
 *
 * @param request - The request.
 * @returns The target, the song and `then`; null when the body isn't JSON or doesn't fit.
 */
export async function readStoriesRequestBody(
  request: Request,
): Promise<(Body & { then: z.infer<typeof storiesThenSchema> | null }) | null> {
  const text = await request.text();
  let rest: unknown = undefined;
  let then = null;
  if (text.trim()) {
    try {
      const { then: asked, ...other } = z.record(z.string(), z.unknown()).parse(JSON.parse(text));
      if (asked !== undefined) then = storiesThenSchema.parse(asked);
      rest = other;
    } catch {
      return null;
    }
  }
  const body = await readStoryTargetBody(
    new Request(request.url, { method: "POST", body: rest ? JSON.stringify(rest) : undefined }),
  );
  // "Then" follows a song: with no track there is nothing for the artist to come after.
  return body && (!then || body.track) ? { ...body, then } : null;
}
