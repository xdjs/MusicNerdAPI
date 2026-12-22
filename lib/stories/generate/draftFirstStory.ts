import { acceptDraft } from "./acceptDraft";
import type { ArtistPassage } from "./types";
import { verifyStoryDrafts } from "./verifyStoryDrafts";
import { writeArtistPassage } from "./writeArtistPassage";

/** An early story must pass the same evidence and recording check as the full batch. */
export async function draftFirstStory(
  artist: string,
  lead: ArtistPassage,
  timeoutMs: number,
  song?: string,
) {
  const page = { ...lead, focus: "artist" as const };
  const written = await writeArtistPassage(artist, page, timeoutMs, song);
  let why = "unsupported";
  const kept = acceptDraft(written, [page], artist, (_, reason) => (why = reason));
  if (!kept) throw new Error(why);
  const draft = song ? { ...kept, kind: "track" as const } : kept;
  const target = song ? { artist, title: song } : undefined;
  const [checked] = await verifyStoryDrafts([draft], [page], (_, reason) => (why = reason), target);
  if (!checked) throw new Error(why);
  return checked;
}
