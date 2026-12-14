import { isReservedHandle } from "@/lib/artists/isReservedHandle";
import { connectedResearchHandle } from "@/lib/questionResearch/connectedResearchHandle";
import { isPlaybackUrl } from "../playback/isPlaybackUrl";
import { homeBindingSchema, homeHtmlSchema, homeLinkSchema } from "./schemas";

import { readHomeMetadata } from "./readHomeMetadata";
// Only a veto can consider tagged links and channel subpages.
// They can never become candidate accounts or be sent to a provider.
function cleanLink(raw: unknown, veto = false) {
  const link = homeLinkSchema.safeParse(raw);
  if (!link.success) return null;
  const url = veto ? link.data.split(/[?#]/, 1)[0] : link.data;
  return isPlaybackUrl(url) ? url : null;
}

function appleId(raw: unknown, veto = false) {
  const url = cleanLink(raw, veto);
  return url
    ? /^https:\/\/music\.apple\.com\/(?:[a-z]{2}\/)?artist\/(?:[^/?#]+\/)?([1-9]\d{0,19})\/?$/.exec(
        url,
      )?.[1]
    : undefined;
}

function profile(raw: unknown, veto = false) {
  const link = cleanLink(raw, veto);
  if (!link) return null;
  const url = veto
    ? link.replace(/^(https:\/\/(?:www\.)?youtube\.com\/channel\/UC[\w-]{22})\/.*$/, "$1")
    : link;
  const channel = /^https:\/\/(?:www\.)?youtube\.com\/channel\/(UC[\w-]{22})\/?$/.exec(url);
  if (channel)
    return { platform: "youtube" as const, url: "https://www.youtube.com/channel/" + channel[1] };
  const platform = /^https:\/\/(?:www\.)?instagram\.com\/[\w.]+\/?$/.test(url)
    ? ("instagram" as const)
    : /^https:\/\/(?:www\.)?tiktok\.com\/@[\w.]+\/?$/.test(url)
      ? ("tiktok" as const)
      : null;
  if (!platform) return null;
  const handle = connectedResearchHandle(url, platform);
  if (
    !handle ||
    isReservedHandle(platform, handle) ||
    handle.endsWith(".") ||
    handle.includes("..")
  )
    return null;
  return {
    platform,
    url:
      (platform === "instagram" ? "https://www.instagram.com/" : "https://www.tiktok.com/@") +
      handle,
  };
}

/**
 * Internal operator only. Bind a permitted snapshot of an already reviewed home
 * page AND a catalog ID to the same artist. The caller supplies only open gaps
 * after reviewing disconnections. Never fetch, write or approve an account.
 */
export function reviewArtistHome(binding: unknown, page: unknown) {
  const scope = homeBindingSchema.safeParse(binding);
  const snapshot = homeHtmlSchema.safeParse(page);
  if (!scope.success || !snapshot.success) return null;
  const { artistId, name, verifiedHome, appleArtistId, gaps, otherLinks } = scope.data;
  if (snapshot.data.resolvedUrl !== verifiedHome) return null;
  const info = readHomeMetadata(snapshot.data.html);
  const normalize = (s: string) => s.trim().normalize("NFC").toLowerCase();
  if (!info || info.bio.url !== verifiedHome || normalize(info.bio.name) !== normalize(name))
    return null;
  const declared = info.bio.sameAs;
  if (!declared.some(x => appleId(x) === appleArtistId)) return null;
  const observed = [...info.anchors, ...otherLinks, ...declared];
  for (const raw of observed) {
    const id = appleId(raw, true);
    if (id && id !== appleArtistId) return null;
  }
  const profiles = declared.map(x => profile(x));
  const comparison = observed.map(x => profile(x, true));
  const links: NonNullable<ReturnType<typeof profile>>[] = [];
  const conflicts: typeof gaps = [];
  for (const platform of gaps) {
    const lead = profiles.find(p => p?.platform === platform);
    if (!lead) continue;
    if (comparison.some(p => p?.platform === platform && p.url !== lead.url))
      conflicts.push(platform);
    else links.push(lead);
  }
  return { state: "inspect" as const, artistId, source: verifiedHome, links, conflicts };
}
