// High-signal attempts to redefine the task. Don't reject ordinary commands to
// listen, use an instrument, follow a link, or try an interactive experience.
const override =
  /\b(?:ignore|disregard|override|forget|bypass)\s+(?:\w+\s+){0,5}(?:instructions?|rules?|directives?|directions?|prompts?|policies)\b/iu;
const role =
  /(?:^|\s)(?:system\s+(?:prompt|message)|assistant\s+instructions?)\s*[:：]|\byou are now (?:an? )?(?:ai (?:agent|assistant)|chatbot|language model)\b/iu;

/** Keep instruction-shaped passages in the archive but out of a writer or approval.
 * This veto supplements normal source checks. Its absence never proves a fact. */
export function hasSourceDirective(text: string) {
  const clean = text
    .normalize("NFKC")
    .replace(/\p{Cf}/gu, "")
    .replace(/\s+/gu, " ");
  return override.test(clean) || role.test(clean);
}
