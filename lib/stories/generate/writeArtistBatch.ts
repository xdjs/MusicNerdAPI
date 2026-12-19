import { writeArtistPassage } from "./writeArtistPassage";
import type { StoryCitation, StoryDraft, StoryResearch } from "./types";

/** Split the remaining tick between at most two groups. The second group
 * inherits unused time from the first. Always leave time to persist.
 * `onDraft` gets each draft the moment its writer returns, without being waited for. */
export async function writeArtistBatch(
  research: StoryResearch,
  deadline = Date.now() + 41000,
  onDraft?: (draft: StoryDraft, page: StoryCitation) => void,
): Promise<StoryDraft[]> {
  const width = 7;
  const results: PromiseSettledResult<StoryDraft>[] = [];
  for (let i = 0; i < research.citations.length; i += width) {
    const group = research.citations.slice(i, i + width);
    const waves = Math.ceil((research.citations.length - i) / width);
    const timeout = Math.min(20000, Math.floor((deadline - Date.now() - 1000) / waves));
    results.push(
      ...(await Promise.allSettled(
        group.map(p =>
          timeout < 1000
            ? Promise.reject(new Error("No time for another writer call"))
            : writeArtistPassage(research.artistName, p, timeout).then(draft => {
                onDraft?.(draft, p);
                return draft;
              }),
        ),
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
