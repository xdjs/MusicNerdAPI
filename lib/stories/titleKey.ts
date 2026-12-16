/**
 * How album and track titles are matched: Music Nerd has no catalog, so a title is the identity
 * (xdjs/MusicNerdWeb#1724). Case and spacing don't count; punctuation does.
 *
 * @param title - A title as a client sent it.
 * @returns The key stored and looked up.
 */
export function titleKey(title: string): string {
  return title.trim().replace(/\s+/g, " ").toLowerCase();
}
