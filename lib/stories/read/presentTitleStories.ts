import type { ReadCard } from "./types";
import type { ReadQuery } from "./schemas";

/** Apply presentation to the selected level only. Seen, images and formats never create a gap. */
export function presentTitleStories(cards: ReadCard[], query?: ReadQuery) {
  const eligible = cards
    .filter(
      e =>
        e.format === (query?.format ?? "standard") &&
        (!query?.requireImage || !!e.card.imageUrl) &&
        !query?.seen.includes(e.card.id),
    )
    .map(e => e.card);
  const kinds = query?.kinds;
  if (kinds) eligible.sort((a, b) => kinds.indexOf(a.kind) - kinds.indexOf(b.kind));
  return eligible.slice(0, query?.limit);
}
