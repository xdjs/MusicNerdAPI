// An interactive release can tell us how to listen. It supplies a production
// credit only if it also describes the creation of the recording.
const tool =
  /\b(?:stems?[\s-]+player|(?:interactive|online|virtual)[\s-]+(?:mix(?:er|ing desk)|player|remix(?:er| tool))|remix (?:tool|app))\b/iu;
const invitation =
  /\b(?:mix|isolate|mute|solo|remix|adjust|blend|download|separate)\b[^.!?\n]{0,55}\b(?:stems|multitracks|vocal tracks|instrument tracks)\b/iu;
const session =
  /\b(?:in the studio|during (?:the )?(?:recording|session)|used (?:a |the |an )?(?:interactive mixer|stem player)|to (?:record|produce|make) the (?:song|track))\b/iu;
const credits = [
  [
    /\b(?:recorded|tracked|taped)\b/iu,
    /\b(?:recorded|tracked|taped|captured|grabó|grabaron|grabamos|gravou|enregistré)\b/iu,
  ],
  [
    /\b(?:producer|produced)\b/iu,
    /\b(?:producer|produced|production|prod\.? by|producción|produjo|produção|produziu)\b/iu,
  ],
  [
    /\b(?:wrote|written|songwriter)\b/iu,
    /\b(?:wrote|written|songwriter|compos(?:er|ed)|escribió)\b/iu,
  ],
  [
    /\b(?:mixed|engineered|mastered)\b/iu,
    /\b(?:mixed|engineer|engineered|mastered|mix by|mixing by|mastering by)\b/iu,
  ],
] as const;

/** Conservative veto on a user action being relabelled as studio work.
 * No inference in the other direction. Independent support is still required. */
export function listenerToolConflict(document: string, claim: string) {
  if (!tool.test(document) && !invitation.test(document)) return false;
  if (session.test(claim) && !session.test(document)) return true;
  const lines = document.split(/[.!?\n]/u);
  for (const [credit, source] of credits) {
    if (!credit.test(claim)) continue;
    if (!source.test(document)) return true;
    // "Recorded with the player" is stronger than "recorded" plus a player link.
    if (
      tool.test(claim) &&
      /\b(?:with|using|via|through|on)\s+(?:(?:the|a|an)\s+)?(?:stem|interactive|online|virtual)\b/iu.test(
        claim,
      ) &&
      !lines.some(line => source.test(line) && tool.test(line))
    )
      return true;
  }
  return false;
}
