/** Where an editor source search is, as the editor shows it. */
export type EditorSourceSearchPhase = "pending" | "running" | "done" | "failed";

/** An editor source search found by its requestId. */
export interface EditorSourceSearch {
  jobId: string;
  artistId: string;
  /** The user who requested it; only they can read or retry it. */
  requesterId: string | null;
  phase: EditorSourceSearchPhase;
  /** Sources the search has added so far. */
  count: number;
}
