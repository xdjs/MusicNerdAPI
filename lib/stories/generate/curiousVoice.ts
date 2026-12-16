// MNTV's Curious tier and citation rules (generate-nuggets/index.ts), for one fixed voice for
// everyone (Sweetman, 2026-12-07). Two edits: the artist focus drops "always keep at least 1"
// (a generation may write no artist story), and the citation rules drop `source.publisher`, which
// the writer no longer returns: the cited page names its own publisher.

export const CURIOUS_TONE = `You're the friend who's been down the rabbit hole. Backstory, tensions, specific moments. Go one layer past what Google would tell you. The reader should feel like they're getting insider knowledge, not a Wikipedia recap.`;

export const CURIOUS_ASSUMED_KNOWLEDGE = `The listener has some music knowledge. Don't reintroduce the artist — they want the backstory, the tensions, and the specific moments that shaped things, not a biography summary.`;

export const CURIOUS_ARTIST_FOCUS = `Pick the angle this artist's research actually supports best: a career turning point, a creative evolution, an artistic philosophy that shaped their sound, a defining tension or collaboration, a named decision that changed their trajectory. Name specific people and moments when they exist in the research. When specific people aren't in the research, pivot to scene, label, regional movement, or release-history context — also backed by citations. Never paraphrase a guess as fact. If no angle has concrete support, REDUCE THE COUNT — never philosophize about the artist being 'mysterious' or 'a blank slate'.`;

/** MNTV's Curious `trackFocus`, verbatim. */
export const CURIOUS_TRACK_FOCUS = `The origin story of this track — who made it, where, what almost went differently. Name key collaborators, the studio or setup, the decision or accident that shaped the final version. Prioritize 'almost didn't happen' moments over general career context. If track-level specifics aren't in the research, pivot to the artist's broader creative moment around the song — but don't invent session details, and don't write ABOUT the absence of track info. Skip the slot if nothing specific exists.`;

/** MNTV has no album tier; its track focus, said of the album. */
export const CURIOUS_ALBUM_FOCUS = `The story of this album — who made it, where, what almost went differently. Name key collaborators, the studio or setup, the decision or accident that shaped the record. Prioritize 'almost didn't happen' moments over general career context. If album-level specifics aren't in the research, pivot to the artist's broader creative moment around the record — but don't invent session details, and don't write ABOUT the absence of album info. Skip the slot if nothing specific exists.`;

export const CURIOUS_DISCOVERY_FOCUS = `Recommend an artist with a genuine thread connecting them. Palette of real links: shared producer, confirmed influence, sample source, label family, session-player overlap, same scene, same city, same micro-genre movement. Pick the most surprising one the research supports. 'Similar vibe' is forbidden. Be specific about the connection and opinionated about where to start. If NO concrete link can be named, SKIP this slot rather than explaining why no recommendation is possible.`;

export const CITATION_RULES = `CITATION RULES — HARD constraints:
1. Every nugget's citIndex MUST point to a real [CIT N] in the research above. No citIndex → no nugget.
2. Do NOT name a publisher you "know" elsewhere unless it's in the cited [CIT N].
3. Do NOT name specific years, quotes, people, or interviews unless they appear verbatim in the cited [CIT N] text.
4. If the only honest citation is the artist's own platform (Bandcamp/their site), use that — don't dress it up as journalism.
5. If research is too thin to support a fact with two verifiable anchors, return fewer nuggets rather than fabricate.

Do not invent URLs. Do not invent publishers. Do not invent years or quotes.`;
