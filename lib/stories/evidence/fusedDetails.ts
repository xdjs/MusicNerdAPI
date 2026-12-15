const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });

/** Withhold claims combining separate events, people, places or shots. */
export function fusedDetails(document: string, copy: string) {
  if (
    /\b(?:held|hosted|organi[sz]ed|curated)\b/iu.test(document) &&
    /\b(?:performed|played a set|appeared onstage|sang)\b/iu.test(copy) &&
    !/\b(?:played|performed|performers?|onstage|sang|sings|live set)\b/iu.test(document)
  )
    return true;
  if (
    /\b(?:geotag(?:ged)?|(?:photo|picture|post) tagged|location tag)\b/iu.test(document) &&
    /\b(?:recorded|tracked|mixed|produced|grew up|hometown|based in|born)\b/iu.test(copy) &&
    !/\b(?:recorded|tracked|mixed|produced|grew up|hometown|based in|born)\b/iu.test(document)
  )
    return true;
  // Adjacent shots are different events. A cue may span them without making them simultaneous.
  if (
    /\b(?:continues?|cuts?|moves?)\b[^.!?\n]{0,58}\b(?:scene|shot|exterior|interior)\b/iu.test(
      document,
    ) &&
    /\binterview\b/iu.test(document) &&
    /\binterview\b[^.!?\n]{0,60}\b(?:during|while|in the)\b[^.!?\n]{0,60}\b(?:scene|shot|exterior|interior)\b/iu.test(
      copy,
    ) &&
    !/\b(?:continues?|cuts?|moves?)\b/iu.test(copy)
  )
    return !Array.from(segmenter.segment(document), s => s.segment).some(
      s => /\binterview\b/iu.test(s) && /\b(?:scene|shot|exterior|interior)\b/iu.test(s),
    );
  return false;
}
