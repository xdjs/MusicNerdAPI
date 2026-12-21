import { artistsByPlatformIds } from "@/lib/recordings/artistsByPlatformIds";
import { deezerRecording } from "@/lib/recordings/deezerRecording";
import { spotifyRecording } from "@/lib/recordings/spotifyRecording";
import type { Recording, ServiceRecording } from "@/lib/recordings/types";

const BRIDGES = [
  { via: "deezer", read: deezerRecording },
  { via: "spotify", read: spotifyRecording },
] as const;

/**
 * Who made a recording, by its ISRC, with no music service a listener must be on (Pete,
 * 2026-12-21): Deezer's public lookup first, Spotify when Deezer doesn't have it or Music
 * Nerd doesn't know its first artist there. The first credited artist must be one Music
 * Nerd knows; others it doesn't know are left out. Names are never compared.
 *
 * @param isrc - The recording's ISRC.
 * @returns The title and the Music Nerd artists, first credit first; null when no service
 *   leads to an artist. Throws only when every service that was asked failed, so an outage
 *   is never taken for "nobody's".
 */
export async function recordingArtists(isrc: string): Promise<Recording | null> {
  let failed: unknown;
  let answered = false;
  for (const { via, read } of BRIDGES) {
    let found: ServiceRecording | null;
    try {
      found = await read(isrc);
      answered = true;
    } catch (e) {
      console.warn(`[recordingArtists] ${via} unavailable:`, e);
      failed = e;
      continue;
    }
    if (!found) continue;
    const known = await artistsByPlatformIds(via, found.artistIds);
    if (!known.has(found.artistIds[0])) continue;
    const artists = found.artistIds.flatMap(id => known.get(id) ?? []);
    return { title: found.title, artists, via };
  }
  if (!answered && failed) throw failed;
  return null;
}
