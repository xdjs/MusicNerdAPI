import { checkStorySupport } from "./checkStorySupport";

type Inputs = Parameters<typeof checkStorySupport>[0];
type Checks = Awaited<ReturnType<typeof checkStorySupport>>;

/**
 * A caption draft the grouped check rejected, or did not answer for, is checked once more on
 * its own. A grouped check can reject a supported caption that the same check passes alone.
 * A failed or misaddressed second check leaves the first verdict in place.
 *
 * @param inputs - Every draft the grouped check was given.
 * @param checks - The grouped check's verdicts, by input index.
 * @returns The verdicts, with each second verdict in place of its first.
 */
export async function recheckCaptionsAlone(inputs: Inputs, checks: Checks): Promise<Checks> {
  const verdicts = new Map(checks.map(c => [c.index, c]));
  const again = inputs.filter(i => i.sourceNote && verdicts.get(i.index)?.supported !== true);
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
