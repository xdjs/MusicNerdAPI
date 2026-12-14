import { normalizeHandle } from "@/lib/instagram/normalizeHandle";
import { instagramAccountSchema, instagramProfileSchema, instagramPostSchema } from "./schemas";

/**
 * Inspect profile.latestPosts as a cheap partial window for a verified account.
 * The result is a review lead, never an upsert, a quotation or a feed checkpoint.
 */
export function reviewInstagramWindow(account: unknown, payload: unknown, now = new Date()) {
  const link = instagramAccountSchema.safeParse(account),
    profile = instagramProfileSchema.safeParse(payload);
  if (
    !Number.isFinite(now.getTime()) ||
    !link.success ||
    !profile.success ||
    profile.data.id !== link.data.accountId ||
    normalizeHandle(profile.data.username) !== normalizeHandle(link.data.handle)
  )
    return { state: "review" as const };
  const { accountId, artistId, handle } = link.data;
  let foreign = 0;
  const leads = profile.data.latestPosts.flatMap(item => {
    const parsed = instagramPostSchema.safeParse(item);
    if (!parsed.success) return [];
    const post = parsed.data;
    if (
      Date.parse(post.timestamp) > now.getTime() ||
      !post.url.endsWith("/" + post.shortCode + "/")
    )
      return [];
    if (
      post.ownerId !== accountId ||
      normalizeHandle(post.ownerUsername) !== normalizeHandle(handle)
    ) {
      if (
        post.ownerId !== accountId &&
        normalizeHandle(post.ownerUsername) !== normalizeHandle(handle)
      )
        foreign++;
      return [];
    }
    return [
      {
        artistId,
        postId: post.id,
        accountId,
        url: post.url,
        caption: post.caption,
        postedAt: post.timestamp,
        attribution: post.coauthorProducers?.length ? ("joint" as const) : ("account" as const),
        locationHint: post.locationName
          ? { name: post.locationName, platformId: post.locationId ?? null }
          : null,
        pinned: post.isPinned ?? false,
      },
    ];
  });
  const unique = leads.filter(
    (lead, i) =>
      !leads.some(
        (v, j) =>
          (v.postId === lead.postId || v.url === lead.url) &&
          (j < i || JSON.stringify(v) !== JSON.stringify(lead)),
      ),
  );
  return {
    state: "partial" as const,
    leads: unique,
    foreign,
    dropped: profile.data.latestPosts.length - foreign - unique.length,
  };
}
