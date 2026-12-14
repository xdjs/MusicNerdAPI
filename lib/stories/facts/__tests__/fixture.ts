import { artistId, recordingId, edition, source } from "../../playback/__tests__/fixture";
export const versionId = "55555555-5555-4555-8555-555555555555";
export const profile = "66666666-6666-4666-8666-666666666666";
export const excerpt =
  "The band recorded two takes of “Blue River” and kept the first take for the release.";
export const current = { ...source, document: excerpt };
export const gate = {
  identity: true,
  scope: true,
  rights: true,
  supported: true,
  uncontested: true,
  lowRisk: true,
  independent: true,
  authority: "original" as const,
};
export const draft = {
  state: "pending_review" as const,
  kind: "track" as const,
  artistId,
  recordingId,
  releaseId: null,
  headline: "The first take",
  body: "The band kept the first take of “Blue River.”",
  relatedName: null,
  sourceKind: source.sourceKind,
  sourceId: source.id,
  sourceRevision: source.revision,
  sourceUrl: source.url,
  attribution: source.attribution,
  excerpt,
};
export const packet = {
  type: "story" as const,
  format: "standard" as const,
  sourceTitle: "Studio log",
  language: "en",
  pipeline: "draft1",
  gate,
  draft,
};
export const audit = {
  cohort: "v1:draft1:en:original:page:track:recording:standard",
  trials: 200,
  failures: 0,
};
export const active = {
  creditId: profile,
  creditedAs: "K.",
  roleAsPrinted: "Producer",
  role: "producer" as const,
  sourceUrl: "https://example.org/blue/river",
  linkedArtistId: null,
  recordingId,
  reviewedAt: "2026-01-01T00:00:00.000Z",
};
export const row = {
  id: edition.storyId,
  versionId,
  artistId,
  recordingId,
  releaseId: null,
  subjects: [],
  revision: 1,
  validUntil: edition.validUntil,
  packet,
  scopeActive: true,
  subjectTitle: "Blue River",
  artistName: "The Band",
  eventCount: 0,
  decision: null,
  decisionVersion: null,
  lastReport: null,
  audit,
  activeCredit: null,
};
export const credit = {
  ...row,
  packet: {
    type: "credit" as const,
    gate,
    entry: active,
    evidence: { type: "placement" as const },
  },
  audit: null,
  activeCredit: active,
};
