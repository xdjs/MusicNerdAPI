import type { SongThenArtist } from "@/lib/stories/types";

/**
 * The one state over both halves of a "song, then the artist" request, for a client that
 * only wants to know whether to keep polling: `researching` while either half is being
 * researched or waiting its turn, then `ready` when either has stories, else the worst of
 * what is left.
 *
 * @param parts - The song's and the artist's own states.
 * @returns The state over both.
 */
export function songThenArtistState(parts: SongThenArtist["parts"]): SongThenArtist["state"] {
  const states: string[] = [parts.song.state, parts.artist.state];
  if (states.includes("researching") || states.includes("waiting")) return "researching";
  for (const state of ["ready", "failed", "none"] as const)
    if (states.includes(state)) return state;
  return "not_started";
}
