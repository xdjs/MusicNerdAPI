import { z } from "zod";
import { DEEZER_API } from "@/lib/musicPlatform/const";
import { RECORDING_ARTISTS_MAX, RECORDING_LOOKUP_MS } from "@/lib/recordings/const";
import type { ServiceRecording } from "@/lib/recordings/types";

const id = z.union([z.number().int().positive(), z.string().regex(/^[1-9]\d*$/)]).transform(String);
const track = z.object({
  title: z.string().min(1),
  artist: z.object({ id }),
  contributors: z.array(z.object({ id })).optional(),
});
// Deezer answers 200 with an error body. 800 is "no such track"; anything else is an outage.
const missing = z.object({ error: z.object({ code: z.literal(800) }) });

/**
 * A recording on Deezer, by its ISRC. Deezer's lookup is public: no account, so no shared
 * quota of ours to exhaust.
 *
 * @param isrc - The recording's ISRC.
 * @returns Its title and Deezer artist IDs, main artist first; null when Deezer doesn't have
 *   it. Throws when Deezer can't be read, so an outage is never taken for "not there".
 */
export async function deezerRecording(isrc: string): Promise<ServiceRecording | null> {
  const res = await fetch(`${DEEZER_API}/track/isrc:${encodeURIComponent(isrc)}`, {
    signal: AbortSignal.timeout(RECORDING_LOOKUP_MS),
  });
  if (!res.ok) throw new Error(`Deezer returned ${res.status}`);
  const body: unknown = await res.json();
  if (missing.safeParse(body).success) return null;
  const found = track.safeParse(body);
  if (!found.success) throw new Error("Deezer returned no track");
  const { title, artist, contributors = [] } = found.data;
  const artistIds = [...new Set([artist.id, ...contributors.map(c => c.id)])];
  return { title, artistIds: artistIds.slice(0, RECORDING_ARTISTS_MAX) };
}
