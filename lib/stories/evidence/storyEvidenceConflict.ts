import { truncatedAttribution } from "./truncatedAttribution";
import { reportedRoleConflict } from "./reportedRoleConflict";
import { ownerActionConflict } from "./ownerActionConflict";
import { adoptedAccount } from "./adoptedAccount";
import { hasSourceDirective } from "./hasSourceDirective";
import { listenerToolConflict } from "./listenerToolConflict";
import { recordingContextOnly } from "./recordingContextOnly";
import { adjacentIntroConflict } from "./adjacentIntroConflict";
import { inflatedCredit } from "./inflatedCredit";
import { fusedDetails } from "./fusedDetails";

type Proposed = {
  document: string;
  headline: string;
  text: string;
  kind: "artist" | "album" | "track" | "discovery";
  subject?: string | null;
  artists?: readonly string[];
  relatedName?: string | null;
};
const recording =
  /\b(?:wrote|co[- ]?wrote|written|songwrit(?:er|ing)|produced|prod\.? by|recorded|engineered|arrang(?:ed|ement)|mastered|mixed|played|sang|samples?|sampled|collaborat(?:or|ed|ion)|featur(?:ed|es|ing)|feat\.?|ft\.?|vocals?|harmonies|bass|guitar|drums|keys|compos(?:ed|er))\b/iu;
const invitation =
  /^(?:(?:the )?(?:listeners?|fans?|you) (?:can|may|are invited to) )?(?:stream|listen (?:to|on|now)|pre[- ]?save|download|play (?:now|on)|buy )|\b(?:out now|available (?:now|on (?:all|every|any|your|major|streaming)))\b/iu;
const substantive =
  /\b(?:stems?|multitracks?|effects|remix(?:er)?|interactive|isolate|mute|solo|chorus|refrain|instrumental|verse|bridge|intro|outro|first time|instead|previously|before|after|until|years?|cassette|vinyl)\b/iu;

const audioRole =
  /\b(?:sang|sings|vocals?|songwrit(?:er|ing)|mixed|mastered|co[- ]?wrote|wrote|produced|engineered|recorded)\b/iu;
const director = /\b(?:directed|director|directing)\b/iu;
const dance = /\bchoreograph(?:ed|er|y|ing)\b/iu;
function unsupportedVideoRole(document: string, copy: string) {
  if (
    !/\b(?:video|clip|visuali[sz]er)\b/iu.test(document) ||
    !(director.test(document) || dance.test(document))
  )
    return false;
  if (director.test(copy) && !director.test(document)) return true;
  if (dance.test(copy) && !dance.test(document)) return true;
  return audioRole.test(copy) && !recording.test(document);
}

/** Narrow vetoes after source selection. A draft still needs an independent
 * evidence check. Keep rejected leads in their original archive for review. */
export function storyEvidenceConflict({
  document,
  headline,
  text,
  kind,
  relatedName,
  artists = [],
  subject,
}: Proposed) {
  const copy = headline + "\n" + text;
  if (
    hasSourceDirective(document) ||
    truncatedAttribution(copy, document, subject, artists) ||
    reportedRoleConflict(document, text) ||
    adoptedAccount(headline, subject, document) ||
    adoptedAccount(text, subject, document) ||
    ownerActionConflict(document, headline) ||
    ownerActionConflict(document, text) ||
    listenerToolConflict(document, headline) ||
    listenerToolConflict(document, text)
  )
    return true;
  if ((kind === "track" || kind === "discovery") && inflatedCredit(document, copy)) return true;
  if (kind === "track" && unsupportedVideoRole(document, copy)) return true;
  if (kind === "track" && subject && adjacentIntroConflict(document, subject, copy)) return true;
  if (fusedDetails(document, copy)) return true;
  const fragment = copy.match(
    /\d[,\d]*:\d{3,}|(?<![\p{L}\p{N}])\p{Lu}[\p{Lu}\p{M}\d]*:\s?(?=\s|\d|\p{Lu})/u,
  );
  if (fragment && !document.includes(fragment[0].trim()) && !subject?.includes(fragment[0].trim()))
    return true;
  if (
    kind === "track" &&
    invitation.test(text.trim()) &&
    !substantive.test(text) &&
    !recording.test(text)
  )
    return true;
  return (
    kind === "discovery" &&
    !!relatedName &&
    !!subject &&
    recordingContextOnly(document, relatedName, subject, copy)
  );
}
