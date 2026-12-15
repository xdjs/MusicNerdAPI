const normalize = (text: string) => text.normalize("NFC").replace(/[’‘]/gu, "'");
// Only studio and career claims in the narrator's voice. A direct quote
// is evaluated separately by the attribution and document checks.
const personal =
  /(?<![\p{L}\p{N}])(?:(?:i|we)(?:'d|'ve)?\s+(?:(?:also|first|originally|actually|later|then|had|just|both)\s+){0,2}(?:wrote|made|took|recorded|kept|cut|sang|filmed|added|played|performed|produced|mixed|mastered|released|sampled|started|used|tracked|bought|met|signed)|(?:our|my)\s+(?:first\s+)?(?:band|group|show|concert|album|song|studio|gig|single|recording|record|label|demo))\b/iu;

/** Detect a writer adopting an original's "we" or "I" as editorial narration. */
export function adoptedAccount(claim: string, subject?: string | null, original = "") {
  let copy = normalize(claim);
  if (!personal.test(copy)) return false;
  if (/^\p{Lu}[\p{L}\p{M}\d &.-]{0,80}:\s/u.test(copy) && normalize(original).includes(copy))
    return false;
  if (subject?.trim()) {
    const work = normalize(subject.trim());
    const title = work.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
    if (personal.test(work)) {
      copy = copy.replace(new RegExp(`(?<![\\p{L}\\p{N}])${title}(?![\\p{L}\\p{N}])`, "giu"), " ");
    }
  }
  // Attribution must be outside the quotation. A verb inside the quote
  // cannot identify the speaker. Other checks still have to verify it.
  const narration = copy.replace(/“[^”]+”|"[^"]+"|«[^»]+»/gu, " ");
  const attributed =
    /\b(?:said|says?|told|recalls?|recalled|writes?|wrote|explains?|explained)\b/iu.test(narration);
  return personal.test(attributed ? narration : copy);
}
