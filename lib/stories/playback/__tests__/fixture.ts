export const artistId = "11111111-1111-4111-8111-111111111111";
export const recordingId = "22222222-2222-4222-8222-222222222222";
export const url = "https://studio.example/interview";
export const excerpt = "The singer cut the chorus twice and kept the first take for the record.";
export const edition = {
  storyId: "33333333-3333-4333-8333-333333333333",
  artistId,
  kind: "track" as const,
  headline: "First take",
  body: "The singer kept the first of two passes at the chorus.",
  originalHeadline: "First take",
  originalBody: "The singer kept the first of two passes at the chorus.",
  format: "standard" as const,
  recordingId,
  releaseId: null,
  imageUrl: null,
  ctaLabel: null,
  ctaUrl: null,
  sourceUrl: url,
  sourceTitle: "Studio notes",
  sourceKind: "vault" as const,
  sourceId: "44444444-4444-4444-8444-444444444444",
  sourceRevision: "a".repeat(64),
  excerpt,
  displayCleared: true,
  validUntil: "2099-01-01T00:00:00.000Z",
  withdrawn: false,
  reviewDigest: null,
};
export const source = {
  id: edition.sourceId,
  artistId,
  sourceKind: edition.sourceKind,
  revision: edition.sourceRevision,
  url,
  document: "Before. " + excerpt + " After.",
  attribution: "page" as const,
};
