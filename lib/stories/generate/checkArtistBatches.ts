import { checkStorySupport } from "./checkStorySupport";
import { ARTIST_CHECK_BATCH as size } from "./const";

/** Bound excerpt output without changing the evidence rule. A checker can
 * only answer for its own four inputs. Never move a verdict to another draft. */
export async function checkArtistBatches(inputs: Parameters<typeof checkStorySupport>[0]) {
  const batches = Array.from({ length: Math.ceil(inputs.length / size) }, (_, i) =>
    inputs.slice(i * size, (i + 1) * size),
  );
  const results = await Promise.allSettled(
    batches.map(async group => {
      const local = group.map((item, index) => ({ ...item, index }));
      const checks = await checkStorySupport(local, true);
      return checks.flatMap(v => {
        if (!group[v.index] || checks.filter(c => c.index === v.index).length !== 1) return [];
        return [{ ...v, index: group[v.index].index }];
      });
    }),
  );
  if (results.length && results.every(r => r.status === "rejected")) throw results[0].reason;
  return results.flatMap(r => (r.status === "fulfilled" ? r.value : []));
}
