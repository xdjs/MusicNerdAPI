import { sql } from "drizzle-orm";
import { rowsOf } from "@/lib/db/rowsOf";
import type { TransactionDb } from "@/lib/ownership/types";
import { authoritySchema } from "./schemas";

/** Same approved-claim or admin boundary as artist edits, in the caller's
 * snapshot. On mutations the caller already holds the artist row lock. */
export async function reviewAccess(
  tx: Pick<TransactionDb, "execute">,
  userId: string,
  artistId?: string,
  lock = false,
) {
  const rows = rowsOf(
    await tx.execute(sql`
 select u.is_admin as admin,exists(
   select 1 from artist_claims c where c.artist_id=${artistId ?? null}::uuid
    and c.user_id=u.id and c.status='approved') as owner
 from users u where u.id=${userId}::uuid ${lock ? sql`for share of u` : sql``}`),
  );
  const auth = authoritySchema.safeParse(rows);
  if (!auth.success) return null;
  const [one] = auth.data;
  if (one.admin) return "admin";
  return artistId && one.owner ? "claimant" : null;
}
