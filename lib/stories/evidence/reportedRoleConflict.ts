const sample = /\b(?:samples?|sampled|sampling|samplea|muestra de|échantillon)\b/iu;
const newTake =
  /\b(?:new|fresh|freshly recorded|newly recorded)\s+(?:(?:studio|lead|backing|background|live|guitar|piano|bass|sax|flute|drum|vocal|violin)\s+)?(?:take|performance|vocal|part|solo|session)s?\b/iu;
function assertsNewTake(text: string) {
  const phrase = newTake.exec(text);
  if (!phrase) return false;
  const lead = text.slice(Math.max(0, phrase.index - 44), phrase.index);
  return !/\b(?:no|not|never|without|didn['’]t)\s+(?:(?:cut|record(?:ed|ing)?|sing|a|any|another|from)\s+){0,3}$/iu.test(
    lead,
  );
}
const announcement =
  /\b(?:line[- ]?up|poster|flyer|billed|bill|listed|announced|scheduled|programme?)\b/iu;
const calledOff =
  /\b(?:cancell?ed|postponed|called off|withdrew|did not appear|fell through|pulled out)\b/iu;
const performed =
  /\b(?:performed|played|appeared onstage|took the stage|sang|shared the stage|live set)\b/iu;
const denied =
  /\b(?:didn['’]t|did not|never|unable to|no longer|was to have|expected to|scheduled to)\b/iu;

/** Negative signals only. A sample, prior notice or instrumental credit can
 * still support a story on its own. Never promote it to a stronger role. */
export function reportedRoleConflict(document: string, claim: string) {
  if (sample.test(document) && assertsNewTake(claim) && !assertsNewTake(document)) return true;
  if (
    announcement.test(document) &&
    calledOff.test(document) &&
    !performed.test(document) &&
    performed.test(claim) &&
    !denied.test(claim)
  )
    return true;
  return (
    /\b(?:produced|producer)\b/iu.test(claim) &&
    /\b(?:bassist|pianist|guitarist|drummer|violinist|keyboardist|instrumentalist|saxophonist)\b/iu.test(
      document,
    ) &&
    !/\b(?:produc(?:ed|ers?|tion)|prod\.? by|beatmaker|produjo|produit|produziu|producción|produção)\b/iu.test(
      document,
    )
  );
}
