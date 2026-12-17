import { writeArtistPassage } from "./writeArtistPassage";
import type { StoryDraft, StoryResearch } from "./types";

/** At most two waves for twelve stories and two recommendations. Leave time
 * for the search and selector (29s combined) and a durable write in one tick. */
export async function writeArtistBatch(research: StoryResearch): Promise<StoryDraft[]> {
  const width = 7;
  const timeout = research.citations.length > width ? 10500 : 16000;
  const results: PromiseSettledResult<StoryDraft>[] = [];
  for (let i = 0; i < research.citations.length; i += width) {
    const group = research.citations.slice(i, i + width);
    results.push(
      ...(await Promise.allSettled(
        group.map(p => writeArtistPassage(research.artistName, p, timeout)),
      )),
    );
  }
  if (results.length && results.every(r => r.status === "rejected")) throw results[0].reason;
  return results.map((r, i) => {
    if (r.status === "fulfilled") return r.value;
    const page = research.citations[i];
    return {
      kind: page.focus ?? "artist",
      citIndex: page.index,
      headline: "",
      text: "",
      recommendedArtist: null,
      writerFailed: true,
    };
  });
}
