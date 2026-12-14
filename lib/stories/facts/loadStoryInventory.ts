import type { TransactionDb } from "@/lib/ownership/types";
import type { Subject } from "../playback/types";
import { loadPlaybackEditions } from "../playback/loadPlaybackEditions";
import { loadFacts } from "./loadFacts";

/** One shared inventory for playback and the missing-question planner. */
export async function loadStoryInventory(tx: Pick<TransactionDb, "execute">, subject: Subject) {
  if (!subject.artistIds.length || subject.match === "conflict" || subject.match === "unresolved")
    return { editions: [], credits: [] };
  const manual = await loadPlaybackEditions(tx, subject);
  const { entries } = await loadFacts(tx, { scope: "playback", subject });
  return {
    editions: [
      ...entries.flatMap(e => [e.edition, e.companion].filter(item => item !== null)),
      ...manual,
    ],
    credits: entries.flatMap(e => (e.credit ? [e.credit] : [])),
  };
}
