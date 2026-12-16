import { isYouTubeTopicAccount } from "@/lib/vault/isYouTubeTopicAccount";
import {
  uploadsBindingSchema,
  uploadsListSchema,
  uploadReferenceSchema,
  uploadItemSchema,
} from "./schemas";

/**
 * Inspect a single uploads page for a separately verified artist channel.
 * Return review links only. Do not persist metadata, set a checkpoint, infer a
 * speaker or feed API data to the writer. An original needs separate clearance.
 */
export function reviewYouTubeUploads(binding: unknown, page: unknown, now = new Date()) {
  const scope = uploadsBindingSchema.safeParse(binding),
    list = uploadsListSchema.safeParse(page);
  if (!scope.success || !list.success || !Number.isFinite(now.getTime()))
    return { state: "review" as const };
  const { channelId, playlistId } = scope.data;
  const allowed = new Set<string>(),
    disputed = new Set<string>();
  for (const raw of list.data.items) {
    const item = uploadItemSchema.safeParse(raw);
    if (item.success) {
      const { snippet: s, contentDetails: d } = item.data;
      if (
        s.channelId === channelId &&
        s.playlistId === playlistId &&
        s.videoOwnerChannelId === channelId &&
        !isYouTubeTopicAccount("youtubechannel", s.videoOwnerChannelTitle) &&
        d.videoId === s.resourceId.videoId &&
        Date.parse(d.videoPublishedAt) <= now.getTime()
      ) {
        allowed.add(d.videoId);
        continue;
      }
    }
    // One contradictory copy invalidates a matching ID wherever else it appears.
    const ref = uploadReferenceSchema.safeParse(raw);
    for (const id of [ref.data?.contentDetails?.videoId, ref.data?.snippet?.resourceId?.videoId])
      if (id) disputed.add(id);
  }
  return {
    state: "partial" as const,
    links: [...allowed]
      .filter(id => !disputed.has(id))
      .map(id => "https://www.youtube.com/watch?v=" + id),
  };
}
