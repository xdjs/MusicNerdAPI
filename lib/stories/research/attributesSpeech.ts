const speech =
  /\b(?:said|says|told|spoke|speaks|revealed|explains|recalls|confessed|admitted|remarked|sang|sings|singing)\b/iu;
const quoted = /["“”‘«»]|(?:^|[^\p{L}\p{N}])['’](?=\S)|(?<=\S)'(?=$|[\s,.!?])/u;

/** Quoted titles are typography, provided they match the known work exactly.
 * A title is not enough to turn account copy into an interview or a vocal credit. */
export function attributesSpeech(claim: string, work: string | null | undefined) {
  const name = work?.trim().replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  const inQuotes =
    name && !/["“”‘«»]/u.test(name)
      ? new RegExp(
          `(?:"${name}[.,]?"|“${name}[.,]?”|‘${name}[.,]?’|'${name}[.,]?'|«${name}[.,]?»)`,
          "giu",
        )
      : null;
  const rest = inQuotes ? claim.replace(inQuotes, " ") : claim;
  return speech.test(rest) || quoted.test(rest);
}
