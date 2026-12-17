import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { currentPassageSql } from "./currentPassageSql";
import type { StoryCitation } from "./types";

/** Check only selected passages, in one round trip. Legacy checkpoints retain their own rules. */
export async function currentPassages(artistId: string, pages: StoryCitation[]) {
  const checks = pages.flatMap(p =>
    p.origin
      ? [sql`select ${p.index}::int as idx where ${currentPassageSql(artistId, p.url, p.origin)}`]
      : [],
  );
  if (!checks.length) return pages;
  const result = await db.execute(sql.join(checks, sql` union all `));
  const current = new Set(
    rowsOf(result).flatMap(row => {
      const parsed = z.object({ idx: z.number().int() }).safeParse(row);
      return parsed.success ? [parsed.data.idx] : [];
    }),
  );
  return pages.filter(p => !p.origin || current.has(p.index));
}
