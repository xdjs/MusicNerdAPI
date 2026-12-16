import { sql } from "drizzle-orm";

/** Catalog placements use the same visibility interval across all lookup forms. */
export const activePlacement = sql`p.withdrawn_at is null and p.reviewed_at<=now() and p.valid_until>now()`;
