/**
 * The one web search an artist's research makes when their saved sources are thin: interviews
 * and profiles that name them.
 *
 * @param artistName - The artist.
 * @returns The search query.
 */
export function artistSearchQuery(artistName: string) {
  return `"${artistName}" musician interview profile recording stories collaborators`;
}
