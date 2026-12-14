import { isEvidenceUrl } from "@/lib/stories/generate/isEvidenceUrl";
import { isPlaybackUrl } from "./isPlaybackUrl";
import type { PlaybackSource } from "./types";

/** A profile, search page or a vault mirror of a caption cannot establish authorship. */
export function isPlaybackSource({ url, sourceKind, attribution }: PlaybackSource) {
  if (!isPlaybackUrl(url) || !isEvidenceUrl(url)) return false;
  const { hostname, pathname, searchParams } = new URL(url);
  if (sourceKind === "social")
    return (
      (attribution === "caption" || attribution === "shared_caption") &&
      /^https:\/\/(?:www\.)?instagram\.com\/(?:p|reel|tv)\/[A-Za-z0-9_-]+\/?$/.test(url)
    );
  if (attribution === "video_description") {
    if (hostname === "youtu.be") return /^\/[\w-]{11}\/?$/.test(pathname);
    return (
      /^(?:www\.)?youtube\.com$/.test(hostname) &&
      ((pathname === "/watch" &&
        searchParams.getAll("v").length === 1 &&
        /^[\w-]{11}$/.test(searchParams.get("v") ?? "")) ||
        /^\/(?:shorts|live)\/[\w-]{11}\/?$/.test(pathname))
    );
  }
  return (
    attribution === "page" &&
    !/(?:^|\.)(?:instagram\.com|youtube\.com|youtu\.be|facebook\.com|tiktok\.com|x\.com|twitter\.com|threads\.(?:com|net))\.?$/.test(
      hostname,
    )
  );
}
