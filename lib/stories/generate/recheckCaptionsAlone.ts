import { checkStorySupport } from "./checkStorySupport";

type Inputs = Parameters<typeof checkStorySupport>[0];
type Checks = Awaited<ReturnType<typeof checkStorySupport>>;

/**
 * A caption draft the grouped check rejected, did not answer for, or backed with a proof that is
 * not in the caption word for word, is checked once more on its own. A grouped check can reject a supported caption that the same check passes alone.
 * A failed or misaddressed second check leaves the first verdict in place.
 *
 * @param inputs - Every draft the grouped check was given.
 * @param checks - The grouped check's verdicts, by input index.
 * @returns The verdicts, with each second verdict in place of its first.
 */
export async function recheckCaptionsAlone(inputs: Inputs, checks: Checks): Promise<Checks> {
  const verdicts = new Map(checks.map(c => [c.index, c]));
  const flat = (s: string) => s.normalize("NFKC").replace(/\s+/g, " ").trim();
  // A grouped check also stitches a proof from two places, which cannot be found word for word.
  const proven = (i: Inputs[number]) => {
    const first = verdicts.get(i.index);
    return first?.supported === true && flat(i.document).includes(flat(first.excerpt));
  };
  const again = inputs.filter(i => i.sourceNote && !proven(i));
  if (!again.length) return checks;
  const seconds = await Promise.allSettled(
    again.map(input => checkStorySupport([{ ...input, index: 0 }], true, 8000)),
  );
  seconds.forEach((second, i) => {
    if (second.status !== "fulfilled" || second.value.length !== 1) return;
    if (second.value[0].index !== 0) return;
    verdicts.set(again[i].index, { ...second.value[0], index: again[i].index });
  });
  return [...verdicts.values()];
}
