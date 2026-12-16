/** Artists checked per provider on each one-minute tick: about a third of the rate the website allowed. */
export const DUE_SNAPSHOTS_PER_TICK = 20;
/** One provider read can take this long, so a tick stops starting them this close to its deadline. */
export const SNAPSHOT_RESERVE_MS = 10_000;
