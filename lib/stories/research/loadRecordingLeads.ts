import { sql } from "drizzle-orm";
import { rowsOf } from "@/lib/db/rowsOf";
import type { TransactionDb } from "@/lib/ownership/types";
import { creditLeadSchema } from "./schemas";

/**
 * Read separately sourced, current recording credits as private leads.
 * No inference of completeness, extra primary artists or identity from credited names.
 * Reviewers see literal roles. The writer only receives independently eligible originals.
 */
export async function loadRecordingLeads(
  tx: Pick<TransactionDb, "execute">,
  recordingId: string | null,
) {
  if (!recordingId) return [];
  const rows = rowsOf(
    await tx.execute(sql`
    select distinct credited_as as "creditedAs",role,role_as_printed as "roleAsPrinted",source_url as "sourceUrl"
    from recording_credits
    where recording_id=${recordingId}::uuid and role<>'primary'
      and withdrawn_at is null and reviewed_at<=now() and valid_until>now()
    order by role,"creditedAs","sourceUrl","roleAsPrinted"
    limit 128`),
  );
  const seen = new Set<string>();
  return rows.flatMap(row => {
    const lead = creditLeadSchema.safeParse(row);
    if (!lead.success) return [];
    const key = JSON.stringify(lead.data);
    if (seen.has(key)) return [];
    seen.add(key);
    return [lead.data];
  });
}
