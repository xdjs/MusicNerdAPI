import { planQuestionResearch } from "@/lib/questionResearch/planQuestionResearch";
import { mapQuestionSocialOriginal } from "@/lib/questionResearch/mapQuestionSocialOriginal";
import { instagramAccountSchema, instagramPostSchema } from "./schemas";

/**
 * Validate one returned public caption after the existing question worker has read it.
 * The account must come from an independently verified binding, never from this result.
 * No feed update, speech inference, account creation or story approval happens here.
 */
export function reviewInstagramTarget(
  account: unknown,
  permalink: unknown,
  item: unknown,
  now = new Date(),
) {
  const link = instagramAccountSchema.safeParse(account);
  const target = instagramPostSchema.shape.url.safeParse(permalink);
  const parsed = instagramPostSchema.safeParse(item);
  const review = { state: "review" as const };
  if (!link.success || !parsed.success || !target.success || !Number.isFinite(now.getTime()))
    return review;
  const { handle, accountId, artistId } = link.data;
  const post = parsed.data;
  if (
    post.ownerId !== accountId ||
    post.url !== target.data ||
    !post.url.endsWith("/" + post.shortCode + "/") ||
    Date.parse(post.timestamp) > now.getTime()
  )
    return review;
  const request = {
    topic: "recording",
    freshness: "stored" as const,
    platform: "instagram" as const,
    evidenceNeed: "social_caption" as const,
    targetUrl: post.url,
  };
  const plan = planQuestionResearch(request, { name: null, id: artistId, instagram: handle });
  if (plan.provider !== "instagram" || plan.limit !== 1 || plan.targetUrl !== post.url)
    return review;
  // No fabricated provider run reference leaves this in-memory validation.
  const original = mapQuestionSocialOriginal(post, plan, request, artistId, "");
  if (
    !original ||
    original.identity !== "confirmed" ||
    original.text !== post.caption ||
    original.url !== post.url
  )
    return review;
  return {
    state: "lead" as const,
    artistId,
    accountId,
    postId: post.id,
    url: post.url,
    caption: post.caption,
    postedAt: post.timestamp,
    attribution: post.coauthorProducers?.length
      ? ("shared_caption" as const)
      : ("caption" as const),
  };
}
