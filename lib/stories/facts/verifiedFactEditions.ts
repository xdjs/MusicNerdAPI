import { storyEvidenceConflict } from "../evidence/storyEvidenceConflict";
import { attributesSpeech } from "../research/attributesSpeech";
import { isDiscoveryPair } from "../generate/isDiscoveryPair";
import { namesArtist } from "../generate/namesArtist";
import { isPlaybackSource } from "../playback/isPlaybackSource";
import { playbackSourceSchema } from "../playback/schemas";
import type { VerifiedEdition } from "../playback/types";
import { findPlaybackTitle } from "../research/findPlaybackTitle";
import { type FactRow } from "./schemas";

function story(f: FactRow, current: unknown): VerifiedEdition | null {
  if (f.packet.type !== "story") return null;
  const { draft: d, format, sourceTitle } = f.packet;
  const result = playbackSourceSchema.safeParse(current);
  if (!result.success) return null;
  const s = result.data;
  const { recordingId, releaseId, artistId } = f;
  if (
    d.artistId !== artistId ||
    d.recordingId !== recordingId ||
    d.releaseId !== releaseId ||
    s.artistId !== artistId ||
    s.id !== d.sourceId ||
    s.sourceKind !== d.sourceKind ||
    s.url !== d.sourceUrl ||
    s.revision !== d.sourceRevision ||
    d.attribution !== s.attribution ||
    !isPlaybackSource(s) ||
    !s.document.includes(d.excerpt) ||
    d.excerpt.trim().replace(/\s+/gu, " ").length < 40
  )
    return null;
  if (
    (recordingId || releaseId) &&
    (!f.subjectTitle || findPlaybackTitle(d.excerpt, f.subjectTitle, [f.artistName]) < 0)
  )
    return null;
  const { kind, headline, body: text, relatedName } = d;
  if (format === "compact" && (Array.from(headline).length > 60 || Array.from(text).length > 200))
    return null;
  const claim = headline + "\n" + text;
  if (
    relatedName &&
    (!namesArtist(d.excerpt, relatedName) ||
      !namesArtist(claim, relatedName) ||
      !isDiscoveryPair(f.artistName, relatedName, d.excerpt, recordingId ? "recording" : "artist"))
  )
    return null;
  if (
    (s.attribution !== "page" && attributesSpeech(claim, f.subjectTitle)) ||
    storyEvidenceConflict({
      artists: [f.artistName],
      document: d.excerpt,
      headline,
      text,
      kind,
      relatedName,
      subject: f.subjectTitle,
    })
  )
    return null;
  return {
    recordingId,
    releaseId,
    format,
    card: {
      id: f.id,
      artistId,
      kind,
      scope: recordingId ? "recording" : releaseId ? "release" : "artist",
      headline,
      text,
      imageUrl: null,
      cta: null,
      source: {
        title: sourceTitle,
        url: s.url,
        attribution: s.attribution,
        citation: { version: 1, headline, text, url: s.url, excerpt: d.excerpt },
      },
    },
  };
}

// A pair is one claim with one evidence revision. Both renderings must pass,
// including the compact wording's attribution and named-artist checks.
export function verifiedFactEditions(f: FactRow, current: unknown) {
  const primary = story(f, current);
  const p = f.packet;
  if (!primary || p.type !== "story" || !p.compact) return { edition: primary, companion: null };
  const { compact, ...same } = p;
  const companion = story(
    { ...f, packet: { ...same, format: "compact", draft: { ...p.draft, ...compact } } },
    current,
  );
  return { edition: companion ? primary : null, companion };
}
