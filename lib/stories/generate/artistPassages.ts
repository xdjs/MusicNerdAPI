import { storyPassageKey } from "./storyPassageKey";
import { ARTIST_WINDOW_CHARS as windowSize } from "./const";
import { createHash } from "node:crypto";
import { publicKnowledgeUrl } from "@/lib/knowledge/publicKnowledgeUrl";
import { isEvidenceUrl } from "./isEvidenceUrl";
import { otherArtistProfile } from "./otherArtistProfile";
import { namesArtist } from "./namesArtist";
import { INSTAGRAM_PASSAGE_LIMIT, MIN_EXCERPT_CHARS } from "./const";
import { promoPenalty } from "./promoPenalty";
import { INSTAGRAM_POST_URL } from "../const";
import type { ArtistDocument, ArtistPassage } from "./types";

// Prefer paragraph and sentence breaks. Each candidate, including overlap, is
// one original interval. No ellipses, reconstructed sentences or joined facts.
function* windows(text: string) {
  let start = 0;
  while (start < text.length) {
    const tail = text.slice(start, start + windowSize);
    let length = tail.length;
    if (start + length < text.length) {
      const breaks = [...tail.matchAll(/\n\s*\n|[.!?][”"’]?\s+/gu)];
      const last = breaks.at(-1);
      if (last && last.index > windowSize / 2) length = last.index + last[0].length;
      else if (tail.lastIndexOf(" ") > windowSize / 2) length = tail.lastIndexOf(" ") + 1;
    }
    const raw = tail.slice(0, length);
    const body = raw.trim();
    if (body.length >= MIN_EXCERPT_CHARS) yield { text: body, start: start + raw.indexOf(body) };
    if (start + length >= text.length) break;
    const before = raw.slice(0, length - 240);
    const overlap = Math.max(before.lastIndexOf("\n"), before.lastIndexOf(". "));
    start += overlap > length - 460 ? overlap + 1 : length - 240;
  }
}

// Ranking limits the selector's input. Correctness still depends on the source check.
function score(text: string, name: string) {
  const actions = text.match(
    /\b(?:recorded|wrote|built|borrowed|remember|recall|made|met|played|painted|asked|produced|told|sampled|bought|recording|designed)\b/gi,
  );
  return (
    Math.min(new Set(actions?.map(a => a.toLowerCase())).size, 4) * 3 +
    Number(namesArtist(text, name)) * 2 +
    Number(/[“"]|\b(?:we|I|our|my)\b/.test(text)) +
    Number(/\b(?:19|20)\d\d\b/.test(text))
  );
}

/** Scan every supplied page before allocating a bounded set of passages across sources.
 * `only` narrows the passages before the allocation, so the budget is never spent on ones
 * the caller would drop: a song run keeps only passages that name the song. */
export function artistPassages(
  name: string,
  documents: ArtistDocument[],
  bytes = 48000,
  used = new Set<string>(),
  only?: (title: string, text: string) => boolean,
) {
  const ranked: { passage: ArtistPassage; score: number }[] = [];
  const seen = new Set<string>();
  for (const { text, url, title, image, locator, vault, instagram } of documents) {
    if (!publicKnowledgeUrl(url) || !isEvidenceUrl(url)) continue;
    if (!vault && !instagram && otherArtistProfile(name, title, url)) continue;
    const digest = createHash("sha256").update(text).digest("hex");
    // An Instagram post is evidence only as the exact caption the reader returned.
    const post = new RegExp(INSTAGRAM_POST_URL, "i").test(url);
    if (post ? instagram?.revision !== digest : instagram) continue;
    const named = !!vault || !!instagram || namesArtist(title, name);
    for (const part of windows(text)) {
      if (!named && !namesArtist(part.text, name)) continue;
      if (only && !only(title, part.text)) continue;
      if (seen.has(part.text)) continue;
      seen.add(part.text);
      const origin = {
        digest,
        locator,
        vault,
        instagram,
        start: part.start,
        end: part.start + part.text.length,
      };
      if (used.has(storyPassageKey(origin))) continue;
      if (used.size && new Set(part.text.toLowerCase().match(/[\p{L}\p{N}]+/gu)).size < 5) continue;
      const passage = { index: 0, title: title.slice(0, 180), url, image, text: part.text, origin };
      const points = score(part.text, name) - (instagram ? promoPenalty(part.text) : 0);
      // A caption with no sign of an event is an announcement, not a lead.
      if (instagram && points < 1) continue;
      ranked.push({ passage, score: points });
    }
  }
  const result: ArtistPassage[] = [];
  const count = new Map<string, number>();
  for (const entry of ranked.sort((a, b) => b.score - a.score)) {
    const key = entry.passage.url;
    const previous = count.get(key) ?? 0;
    count.set(key, previous + 1);
    entry.score -= Math.min(previous, 3) * 2;
  }
  let captions = 0;
  for (const { passage } of ranked.sort((a, b) => b.score - a.score)) {
    const size = Buffer.byteLength(passage.text) + Buffer.byteLength(passage.title) + 32;
    if (size > bytes) continue;
    if (passage.origin.instagram && captions++ >= INSTAGRAM_PASSAGE_LIMIT) continue;
    result.push({ ...passage, index: result.length + 1 });
    bytes -= size;
    if (result.length === 64) break;
  }
  return result;
}
