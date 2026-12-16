import { refreshDueLatestSnapshots } from "./refreshDueLatestSnapshots";

/**
 * One tick of saving releases for artists due a check, every provider at once.
 * A provider that breaks is logged and never stops the others or the tick.
 *
 * @param deadline - When the tick must stop, in epoch milliseconds.
 */
export async function refreshAllDueLatestSnapshots(deadline: number): Promise<void> {
  await Promise.all(
    (["spotify", "deezer", "inprocess"] as const).map(provider =>
      refreshDueLatestSnapshots(provider, deadline).then(
        n => n > 0 && console.debug(`[latest/due] saved ${n} ${provider} snapshot(s)`),
        e => console.error(`[latest/due] ${provider} failed:`, e instanceof Error ? e.message : e),
      ),
    ),
  );
}
