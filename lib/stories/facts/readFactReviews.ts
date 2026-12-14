import { db } from "@/lib/db/db";
import { loadFacts } from "./loadFacts";
import { reviewAccess } from "./reviewAccess";
import type { ReviewFilters } from "./schemas";

/** Per-artist inbox for approved claimants. Admins may inspect the global queue. */
export async function readFactReviews(userId: string, input: ReviewFilters) {
  return db.transaction(
    async tx => {
      const role = await reviewAccess(tx, userId, input.artistId);
      if (!role) return 403 as const;
      const list = await loadFacts(tx, { ...input, scope: "inbox", admin: role === "admin" });
      return {
        reviews: list.entries
          .filter(item => input.view !== "pending" || item.review.state === "pending")
          .map(({ review }) => ({ ...review, artistId: input.artistId ?? review.artistId })),
        nextBefore: list.nextBefore,
      };
    },
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
}
