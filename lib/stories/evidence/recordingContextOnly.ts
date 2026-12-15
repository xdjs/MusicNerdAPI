import { namesArtist } from "../generate/namesArtist";
import { findPlaybackTitle } from "../research/findPlaybackTitle";
const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });
const collateral =
  /\b(?:festival poster|posters?|same bill|line[- ]?up|flyers?|cover (?:photograph|photo|art)|promo|(?:music |official )?videos?|clips?|reels?|danc(?:ing|es) (?:to|in)|footage|visuali[sz]er|directed|co-billed)\b/iu;
const recording =
  /\b(?:wrote|co[- ]?wrote|written|songwrit(?:er|ing)|produced|prod\.? by|recorded|engineered|arrang(?:ed|ement)|mastered|mixed|played|sang|samples?|sampled|collaborat(?:or|ed|ion)|featur(?:ed|es|ing)|feat\.?|ft\.?|vocals?|harmonies|bass|guitar|drums|keys|compos(?:ed|er))\b/iu;
const clipWork =
  /\b(?:produced|featured|appears?|played|performed|danced?|starred|collaborated)\b[^.!?\n]{0,42}\b(?:video|clip|reel|film|visuali[sz]er|poster)\b|\b(?:video|clip|reel|film) (?:features|starring|by|directed|produced|credits)\b/iu;
// A single sentence can credit both a recording and its video. Keep
// the person and their role together before testing the surrounding work.
const creditBreak = /\s*(?:;|,?\s+(?:while|whereas|but)\s+)\s*/iu;
const namedElsewhere =
  /\b(?:another|other|different|next|earlier|later|second)\s+(?:song|track|recording|single|record|cut)\b|["“‘]|(?:^|\s)'(?=\w)/iu;
const namedWork =
  /\b(?:[Tt]he|[Tt]his) (?:song|track|recording|single) (?:called |titled |named )?\p{Lu}/u;

const declined =
  /\b(?:declined|refused|turned down|rejected|never accepted|did(?:n['’]t| not) accept|was unable to|did(?:n['’]t| not) (?:play|appear|perform|record|sing|join)|sat out)\b(?!\s+to (?:comment|discuss|explain))/iu;
const request =
  /\b(?:invited|invitation|approached|offered|asked\b[^.!?\n]{0,60}\bto (?:play|record|sing|join|perform|contribute))\b/iu;
const performed =
  /\b(?:played|performed|recorded|produced|sang|engineered|mixed|wrote|co[- ]?wrote|arranged|mastered|contributed|sampled)\b/iu;

// A denied or proposed role is never sufficient music evidence. A separate,
// affirmative contribution can still go on to the ordinary source checks.
function onlyInvitation(lines: string[]) {
  const proposals = lines.filter(line => declined.test(line) || request.test(line));
  if (!proposals.length) return false;
  return !lines.some(line => {
    if (!proposals.includes(line)) return recording.test(line) && !clipWork.test(line);
    const clauses = line.split(/\s+(?:and|then|although|after)\s+|,\s*/iu);
    return clauses.some(
      clause => performed.test(clause) && !declined.test(clause) && !request.test(clause),
    );
  });
}

/** Separate a musical contribution from an invitation, artwork, a bill or a video. */
export function recordingContextOnly(document: string, peer: string, title: string, copy: string) {
  const lines = Array.from(segmenter.segment(document), s => s.segment);
  const mentions = lines.flatMap((sentence, index) =>
    sentence
      .split(creditBreak)
      .filter(line => namesArtist(line, peer))
      .map(line => ({ line, index })),
  );
  if (!mentions.length) return true;
  const claims = Array.from(segmenter.segment(copy), s => s.segment)
    .flatMap(s => s.split(creditBreak))
    .filter(line => namesArtist(line, peer));
  if (onlyInvitation(mentions.map(m => m.line)) || onlyInvitation(claims)) return true;
  if (!collateral.test(document)) return false;
  return !mentions.some(({ line, index }) => {
    if (!recording.test(line) || clipWork.test(line)) return false;
    if (findPlaybackTitle(line, title) >= 0) return true;
    // Reviews may put the work in a video heading and describe the actual
    // song in the next lines. Preserve a linked musical role, never an
    // unrelated byline or a credit for directing or appearing in the clip.
    if (index < 1 || namedWork.test(line) || namedElsewhere.test(line) || collateral.test(line))
      return false;
    const music =
      /\b(?:the|this) (?:song|track|recording|single)\b|\bsampled (?:voice|vocals?|guitars?|drums?)\b|^(?:song|track|recording|single)\s+(?:mixed|produced|mastered|written|recorded|engineered)\s+by\b/iu;
    if (!music.test(line.trim())) return false;
    for (let i = index - 1; i >= Math.max(0, index - 2); i--) {
      if (findPlaybackTitle(lines[i], title) >= 0) return true;
      if (
        namedElsewhere.test(lines[i]) ||
        !/\b(?:song|track|recording|single|offering)\b/iu.test(lines[i])
      )
        return false;
    }
    return false;
  });
}
