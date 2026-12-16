import type { VerifiedEdition } from "../playback/types";
import type { ReadCard } from "./types";

/**
 * Rank only the reviewed artist slots in a recording read. The existing order
 * within one artist and format is newest first. Use the verified subject,
 * never the words in the story. Keep the owner and proof out of public cards.
 */
export function rotateArtistStories(
  cards: ReadCard[],
  editions: VerifiedEdition[],
  artistIds: string[],
): ReadCard[] {
  if (artistIds.length < 2) return cards;
  const owners = new Map<string, string>();
  for (const { card } of editions) {
    if (card.kind === "artist" && card.scope === "artist" && artistIds.includes(card.artistId)) {
      owners.set(card.id, card.artistId);
    }
  }
  const ranked = [...cards];
  for (const format of ["standard", "compact"] as const) {
    const turns = new Map(artistIds.map(id => [id, [] as ReadCard[]]));
    const slots: number[] = [];
    cards.forEach((item, position) => {
      if (item.format !== format || item.card.kind !== "artist") return;
      const id = owners.get(item.card.id);
      if (id === undefined) return;
      slots.push(position);
      turns.get(id)?.push(item);
    });
    let next = 0;
    for (let round = 0; next < slots.length; round++) {
      for (const list of turns.values()) {
        if (round < list.length) ranked[slots[next++]] = list[round];
      }
    }
  }
  return ranked;
}
