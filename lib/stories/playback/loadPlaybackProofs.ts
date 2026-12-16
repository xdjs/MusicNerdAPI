import { sql } from "drizzle-orm";
import { z } from "zod";
import { rowsOf } from "@/lib/db/rowsOf";
import type { TransactionDb } from "@/lib/ownership/types";
import { currentStorySourcesSql } from "./currentStorySourcesSql";
import { playbackSourceSchema } from "./schemas";
import type { PlaybackSource } from "./types";

type Need = {
  key: string;
  id: string;
  kind: PlaybackSource["sourceKind"];
  mode: "story" | "line" | "edition";
  fragment: string;
};
const row = playbackSourceSchema.extend({ proofKey: z.string() });
// SQL's locale-specific whitespace class differs from JavaScript's trim and /\s/.
const spaces =
  " \t\n\r\v\f\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff";
const whitespace = "[" + spaces + "]+";

/**
 * Look up proofs independently, including multiple claims on one original.
 * Archive capture separates HTML regions with U+2029. A byline must
 * occupy a whole line or section, just as in verifiedFactCredit.
 * Only a matched substring or a complete credit line leaves Postgres. Older
 * editions may also use the existing NFKC and whitespace equivalence.
 */
export async function loadPlaybackProofs(
  tx: Pick<TransactionDb, "execute">,
  artists: string[],
  needs: Need[],
) {
  const proofs = new Map<string, PlaybackSource>();
  if (!needs.length) return proofs;
  const originals = currentStorySourcesSql(artists, [...new Set(needs.map(p => p.id))]);
  const data = rowsOf(
    await tx.execute(sql`
    with originals as materialized (${originals}),
    wanted as (select * from jsonb_to_recordset(${JSON.stringify(needs)}::jsonb)
        as x(key text, id uuid, kind text, mode text, fragment text))
    select w.key as "proofKey",o.id,o."artistId",o."sourceKind",o.url,o.revision,o.attribution,
      case when w.mode='line' then
        (select l from regexp_split_to_table(o.document,'['||chr(10)||chr(8233)||']') l
           where btrim(l,${spaces})=w.fragment limit 1)
        when strpos(o.document,w.fragment)>0 then
          substr(o.document,strpos(o.document,w.fragment),char_length(w.fragment))
        when w.mode='edition' then (
          select substr(n.body,strpos(n.body,n.proof),char_length(n.proof))
          from (select regexp_replace(normalize(o.document,NFKC),${whitespace},' ','g') as body,
               trim(regexp_replace(normalize(w.fragment,NFKC),${whitespace},' ','g')) as proof) n
          where strpos(n.body,n.proof)>0)
      end as document
    from originals o join wanted w on w.id=o.id and w.kind=o."sourceKind"
    where length(btrim(w.fragment))>0`),
  );
  for (const value of data) {
    const parsed = row.safeParse(value);
    if (!parsed.success) continue;
    const { proofKey, ...proof } = parsed.data;
    proofs.set(proofKey, proof);
  }
  return proofs;
}
