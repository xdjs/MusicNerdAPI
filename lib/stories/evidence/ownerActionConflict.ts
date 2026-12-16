const property =
  /(?<![\p{L}\p{N}])([\p{L}\p{M}]+)'s\s+(?:(?:old|new|first|former|recording|home|tape|family)\s+){0,2}(?:home|house|crib|place|flat|apartment|bedroom|garage|room|studio|venue|piano|guitar|keyboard|recorder|microphone|mic|drums?|synth|car|van)(?![\p{L}\p{N}])/gu;
const action =
  "(?:helped|paid|invested|funded|financed|lent|gave|bought|wrote|produced|recorded|played|made|tracked|mixed|mastered|engineered|performed|sang)";
const clean = (text: string) => text.normalize("NFC").replace(/[’‘]/gu, "'").toLowerCase();

/** An owner mentioned only in a possessive is not evidence of who helped,
 * played or paid. A separate mention leaves the question to the checker. */
export function ownerActionConflict(original: string, claim: string) {
  const source = clean(original);
  const copy = clean(claim);
  for (const [, owner] of source.matchAll(property)) {
    // The capture only contains Unicode letters and marks.
    const word = `(?<![\\p{L}\\p{N}])${owner}(?![\\p{L}\\p{N}]|'s\\b)`;
    if (new RegExp(word, "u").test(source)) continue;
    const active = new RegExp(`${word}\\s+(?:also\\s+|had\\s+)?${action}\\b`, "u");
    const passive = new RegExp(`\\b${action}\\s+by\\s+(?:(?:her|his|their|the)\\s+)?${word}`, "u");
    if (active.test(copy) || passive.test(copy)) return true;
  }
  return false;
}
