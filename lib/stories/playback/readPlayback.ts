import { db } from "@/lib/db/db";
import { loadPlaybackSubject } from "./loadPlaybackSubject";
import { loadStoryInventory } from "../facts/loadStoryInventory";
import { selectFactPlayback } from "../facts/selectFactPlayback";
import type { PlaybackRequest } from "./types";

/** The same database snapshot decides both identity and display eligibility. */
export async function readPlayback(input: PlaybackRequest) {
  return db.transaction(
    async tx => {
      const subject = await loadPlaybackSubject(tx, input);
      const inventory = await loadStoryInventory(tx, subject);
      return selectFactPlayback(input, subject, inventory);
    },
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
}
