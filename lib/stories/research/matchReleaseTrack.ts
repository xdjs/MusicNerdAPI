import { storefrontTrackUrl } from "./storefrontTrackUrl";
import {
  releaseApprovalSchema,
  releaseResponseSchema,
  releaseListSchema,
  releaseRecordingSchema,
} from "./schemas";

import { normalizeCreditName } from "./normalizeCreditName";
import { storefrontTitle } from "./storefrontTitle";
import { storefrontMetadata } from "./storefrontMetadata";
import type { z } from "zod";
import type { ResearchBrief } from "./types";
const leadKey = (name: string) =>
  storefrontTitle(name)
    .normalize("NFD")
    .replace(/(?<=\p{Script=Latin})\p{M}+/gu, "");

/** The approved release, track list, duration and recording must all agree. */
export function matchReleaseTrack(
  brief: ResearchBrief,
  approval: z.infer<typeof releaseApprovalSchema>,
  album: z.infer<typeof releaseResponseSchema>,
  track: z.infer<typeof releaseResponseSchema>,
  now: Date,
) {
  const { target, missing, discovery } = brief;
  if (!missing.includes("track") && !(discovery === "direct" && missing.includes("discovery")))
    return null;
  const { artistId, recordingId, releaseId, verifiedAlbum, durationMs, reviewedAt, validUntil } =
    approval;
  const artist = target.artists.find(a => a.id === artistId);
  if (
    !artist ||
    artist.recordingConflict ||
    recordingId !== target.recording?.id ||
    releaseId !== target.release?.id ||
    Date.parse(reviewedAt) > now.getTime() ||
    Date.parse(validUntil) <= now.getTime()
  )
    return null;
  const link = storefrontTrackUrl(target, approval, album, track);
  if (!link) return null;
  const { url, origin } = link;
  const release = releaseListSchema.safeParse(storefrontMetadata(album.html));
  const song = releaseRecordingSchema.safeParse(storefrontMetadata(track.html));
  if (!release.success || !song.success) return null;
  const a = release.data,
    s = song.data;
  const artistMatches = [a.byArtist, s.byArtist].every(
    b => b["@id"] === origin && normalizeCreditName(b.name) === normalizeCreditName(artist.name),
  );
  const work = leadKey(target.recording.title);
  if (
    !work ||
    !artistMatches ||
    a["@id"] !== verifiedAlbum ||
    s["@id"] !== url ||
    normalizeCreditName(a.name) !== normalizeCreditName(target.release.title) ||
    normalizeCreditName(s.inAlbum.name) !== normalizeCreditName(a.name) ||
    leadKey(s.name) !== work
  )
    return null;
  const refs = s.inAlbum.albumRelease.filter(x => x["@type"] === "MusicRelease");
  if (refs.length !== 1 || refs[0]["@id"] !== verifiedAlbum) return null;
  const list = a.track.itemListElement;
  if (list.length !== a.track.numberOfItems || list.some((e, i) => e.position !== i + 1))
    return null;
  const entries = list.filter(e => leadKey(e.item.name) === work || e.item["@id"] === url);
  if (entries.length !== 1) return null;
  const { item, position } = entries[0];
  if (
    item["@id"] !== url ||
    storefrontTitle(item.name) !== storefrontTitle(s.name) ||
    item.duration !== s.duration
  )
    return null;
  const time = /^P(\d{2})H([0-5]\d)M([0-5]\d)S$/.exec(s.duration);
  if (
    !time ||
    Math.floor(durationMs / 1000) !==
      Number(time[1]) * 3600 + Number(time[2]) * 60 + Number(time[3])
  )
    return null;

  return {
    album: a,
    song: s,
    item,
    position,
    url,
    titleReview: storefrontTitle(s.name) !== storefrontTitle(target.recording.title),
  };
}
