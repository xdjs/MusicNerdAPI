import { playbackInventory } from "../read/playbackInventory";
import type { ReadCard } from "../read/types";
import type { Story } from "../types";
import type { StorySelection, Subject, VerifiedEdition } from "./types";

/** Resolve archive coverage before either presentation, regardless of prior plays or format. */
export function playbackCoverage<K extends Story["kind"], T extends VerifiedEdition | ReadCard>(
  input: StorySelection<K>,
  subject: Subject,
  editions: T[],
) {
  const { artistIds, recordingId, releaseId } = subject;
  const inventory = playbackInventory(input, subject, editions);
  function state(kind: Story["kind"]): "unresolved" | "available" | "missing" {
    const exact = kind === "track" || (kind === "discovery" && input.discovery === "direct");
    if (!artistIds.length || (exact && !recordingId) || (kind === "album" && !releaseId))
      return "unresolved";
    return inventory.some(e => e.card.kind === kind) ? "available" : "missing";
  }
  const coverage = input.kinds.map(kind => ({ kind, state: state(kind) }));
  return { inventory, coverage };
}
