import { rowsOf } from "@/lib/db/rowsOf";
import type { TransactionDb } from "@/lib/ownership/types";
import { currentStorySourcesSql } from "../playback/currentStorySourcesSql";
import { playbackSourceSchema } from "../playback/schemas";
import { assessFact } from "./assessFact";
import { factSchema, cursorSchema } from "./schemas";
import { selectFactRows, type Query } from "./selectFactRows";
export async function loadFacts(tx: Pick<TransactionDb, "execute">, q: Query) {
  const { raw, limit, admin } = await selectFactRows(tx, q);
  if (q.scope !== "inbox" && raw.length > limit) throw Error("Incomplete fact inventory");
  const cursor = cursorSchema.safeParse(raw[limit - 1]);
  if (raw.length > limit && !cursor.success) throw Error("Invalid fact cursor");
  const nextBefore = raw.length > limit && cursor.success ? cursor.data.id : null;
  const rows = raw.slice(0, limit).flatMap(value => {
    const parsed = factSchema.safeParse(value);
    return parsed.success ? [parsed.data] : [];
  });
  const sources = rows.flatMap(r =>
    r.packet.type === "story"
      ? [r.packet.draft.sourceId]
      : r.packet.evidence.type === "vault"
        ? [r.packet.evidence.sourceId]
        : [],
  );
  const docs = sources.length
    ? rowsOf(
        await tx.execute(
          currentStorySourcesSql([...new Set(rows.map(r => r.artistId))], [...new Set(sources)]),
        ),
      )
    : [];
  const originals = new Map(
    docs.flatMap(d => {
      const parsed = playbackSourceSchema.safeParse(d);
      return parsed.success
        ? [[parsed.data.sourceKind + ":" + parsed.data.id, parsed.data] as const]
        : [];
    }),
  );
  const entries = rows.flatMap(row => {
    const d =
      row.packet.type === "story"
        ? row.packet.draft
        : row.packet.evidence.type === "vault"
          ? row.packet.evidence
          : null;
    const result = assessFact(row, d ? originals.get(d.sourceKind + ":" + d.sourceId) : undefined);
    if (!result) return [];
    return [
      { ...result, review: { ...result.review, ...(admin ? { lastReport: row.lastReport } : {}) } },
    ];
  });
  return { entries, nextBefore };
}
