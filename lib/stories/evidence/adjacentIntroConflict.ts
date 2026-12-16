import { namesArtist } from "../generate/namesArtist";

const intro = /\b(?:intro(?:duction)?|preface|skit|interlude|prologue)\b/iu;
const into =
  /\b(?:leads?|led|flows?|segues?|cuts?) (?:directly )?into\b|\b(?:precedes?|comes? before|right before)\b/iu;
const opening = /\b(?:starts?|opens?|begins?|kicks? off) (?:with|on|as)\b/iu;
const sentences = new Intl.Segmenter("en", { granularity: "sentence" });

/** A separate introduction leading into a song cannot establish how that song opens. */
export function adjacentIntroConflict(document: string, title: string, copy: string) {
  if (!opening.test(copy) || !intro.test(document) || !into.test(document)) return false;
  let precedes = false;
  for (const { segment } of sentences.segment(document)) {
    if (opening.test(segment) && namesArtist(segment, title)) return false;
    const transition = into.exec(segment);
    if (!transition || !intro.test(segment.slice(0, transition.index))) continue;
    const next = segment.slice(transition.index + transition[0].length);
    if (namesArtist(next, title)) precedes = true;
  }
  return precedes;
}
