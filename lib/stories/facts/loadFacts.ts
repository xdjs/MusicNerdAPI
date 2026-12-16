import type { TransactionDb } from "@/lib/ownership/types";
import { loadPlaybackProofs } from "../playback/loadPlaybackProofs";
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
  const needs: Parameters<typeof loadPlaybackProofs>[2] = [];
  for (const { id: key, packet } of rows) {
    if (packet.type === "story") {
      const d = packet.draft;
      needs.push({ key, id: d.sourceId, kind: d.sourceKind, mode: "story", fragment: d.excerpt });
    } else if (packet.evidence.type === "vault") {
      const { roleAsPrinted, creditedAs } = packet.entry;
      needs.push({
        key,
        id: packet.evidence.sourceId,
        kind: "vault",
        mode: "line",
        fragment: roleAsPrinted + " " + creditedAs,
      });
    }
  }
  const originals = await loadPlaybackProofs(tx, [...new Set(rows.map(r => r.artistId))], needs);
  const entries = rows.flatMap(row => {
    const result = assessFact(row, originals.get(row.id));
    if (!result) return [];
    return [
      {
        ...result,
        review: {
          ...result.review,
          ...(admin ? { lastReport: row.lastReport } : {}),
        },
      },
    ];
  });
  return { entries, nextBefore };
}
