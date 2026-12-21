/** Max per-job draft diagnostics. Excess drops count towards omitted. */
export const MAX_STORY_REJECTIONS = 32;
/** Checker and song/album writer. */
export const MODEL_STORIES = "google/gemini-3.5-flash-lite";
/** Up to two of each kind, as MNTV writes at the Curious tier. */
export const STORIES_PER_KIND = 2;
/** The writer's and the checker's call limit. */
export const STORIES_MODEL_TIMEOUT_MS = 30_000;
/** A slice shorter than this cannot fit a model call and the writes after it. */
export const STORIES_MIN_SLICE_MS = 35_000;
/** Pages asked of each Exa search. */
export const STORIES_SEARCH_RESULTS = 6;
/** Song and album prompt prefix. Artist jobs select passages across the source. */
export const STORIES_PAGE_PROMPT_CHARS = 3_000;
/** A checker excerpt shorter than this proves nothing (MNTV's floor). */
export const MIN_EXCERPT_CHARS = 40;
/** Hosts that are never evidence on their own (MNTV's verifier list). */
export const NON_EVIDENCE_HOSTS = [
  "spotify.com",
  "apple.com",
  "google.com",
  "bing.com",
  "duckduckgo.com",
];
/** Where copied story photos live, inside the public vault bucket. */
export const STORY_IMAGE_PREFIX = "stories";
/** Smallest and largest photo copied; smaller is an icon, larger is not a page photo. */
export const STORY_IMAGE_MIN_BYTES = 5_000;
export const STORY_IMAGE_MAX_BYTES = 5_000_000;

/** How long to wait for a photo: an image CDN resizing on first request can take several seconds. */
export const STORY_IMAGE_TIMEOUT_MS = 12_000;

/** Artist research via the same AI Gateway. The selector returns IDs, never copy. */
export const MODEL_STORY_SELECTION = "openai/gpt-6-luna";
export const MODEL_STORY_EDIT = "openai/gpt-6.1-terra";

/** Allow a full tick for search and writing, or evidence, editorial review and photos. */
export const ARTIST_MIN_SLICE_MS = 50000;
export const ARTIST_WINDOW_CHARS = 1600;
/** Artist runs should have six distinct stories when the material allows, never a minimum. */
export const ARTIST_STORY_LIMIT = 12;
export const ARTIST_STORY_TARGET = 6;
/** A song's own research keeps at most this many stories: fewer sources, a smaller run. */
export const SONG_STORY_LIMIT = 4;
/** Captions are short and plentiful. Most of the 64 passages stay with articles and PDFs. */
export const INSTAGRAM_PASSAGE_LIMIT = 16;
/** Added to a model's instructions only when one of its inputs carries `instagramContext`. */
export const INSTAGRAM_CAPTION_RULES = ` A source note beginning "Caption posted from the artist's own Instagram account" marks its passage as a caption from that account, and is the only thing that ties the passage to the artist. For such a passage: a first-person statement (I, we, my, our) is the artist speaking, so tell it as the artist's own account and refer to the artist by name. The source link already shows where it was posted, so never mention Instagram, the caption, the post or the account in a headline or story. A tag, mention or hashtag does not prove a credit, a collaboration or a relationship; a credit counts only when the passage states it in words. The post date does not prove when an event happened, so never date an event by it. Promotional lines such as out now, link in bio, tickets or tour dates are not a story. Every claim about what happened must be backed by the passage itself.`;
/** A verifier response has room for four independent excerpts. */
/** Checker only. The account settles whose words a caption is, and one caption can back a
 * headline and a body from different paragraphs. */
export const INSTAGRAM_CHECK_RULES = ` For a caption, the source note settles whose account it is: I, we, my and our are the named artist, so a draft that tells a first-person statement about the artist by name matches on identity. Reject a caption draft for identity only when the caption says someone else did it. Judge the body against the whole caption; the excerpt has to back the headline only. One name can be an event, a release and a song at once; a draft that uses it the way the caption does is not a contradiction.`;
/** Selector only. Leads the writer would decline. */
export const INSTAGRAM_SELECT_RULES = ` Among captions, skip a teaser for something told elsewhere, such as an episode, video or newsletter, and a list of activities with no single moment.`;

export const ARTIST_CHECK_BATCH = 4;
