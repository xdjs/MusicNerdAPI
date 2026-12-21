import { NextResponse } from "next/server";
import { z } from "zod";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { ISRC } from "@/lib/recordings/const";
import { storiesThenSchema } from "@/lib/stories/schemas";
import { validateStoriesQuery } from "@/lib/stories/validateStoriesQuery";

const pollSchema = z.object({
  then: storiesThenSchema.nullable(),
  isrc: z.string().regex(ISRC).nullable(),
  song: z
    .string()
    .regex(/^[A-Za-z0-9]{22}$/)
    .nullable(),
});

/**
 * The query of a stories request's status URL: the `track` and `album` the stories read
 * takes (`validateStoriesQuery`), and for a "song, then the artist" request its `then` and
 * the recording (`isrc` or `song`) whose credit the artist's job carries.
 *
 * @param query - The status URL's query.
 * @returns What the poll is about, or a 400 response.
 */
export function validateStoriesRequestQuery(query: URLSearchParams) {
  const titles = validateStoriesQuery(query);
  if (titles instanceof NextResponse) return titles;
  const poll = pollSchema.safeParse({
    then: query.get("then"),
    isrc: query.get("isrc"),
    song: query.get("song"),
  });
  if (!poll.success || (poll.data.then && !titles.target.track))
    return NextResponse.json(
      {
        status: "error",
        error:
          'then must be "artist", with a track; song a Spotify track ID; isrc a recording code',
      },
      { status: 400, headers: { ...getCorsHeaders(), "Cache-Control": "no-store" } },
    );
  return { ...titles, ...poll.data };
}
