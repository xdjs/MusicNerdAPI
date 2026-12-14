import type { ResearchTarget } from "../types";
import { rankStoryEvidence } from "../rankStoryEvidence";
import type { ResearchBrief } from "../types";

export const a = "11111111-1111-4111-8111-111111111111";
export const b = "22222222-2222-4222-8222-222222222222";
export const r = "33333333-3333-4333-8333-333333333333";
export const release = "44444444-4444-4444-8444-444444444444";
export const song: ResearchTarget = {
  artists: [
    { id: a, name: "Day One" },
    { id: b, name: "Red Pencil" },
  ],
  recording: { id: r, title: "Turn Again" },
  release: { id: release, title: "Rooms" },
};
export const page = {
  id: "55555555-5555-4555-8555-555555555555",
  artistId: a,
  sourceKind: "vault" as const,
  revision: "a".repeat(64),
  url: "https://reporter.example/feature",
  document: "Day One first wrote songs between shifts at a neighborhood bakery.",
  attribution: "page" as const,
};
export const post = {
  id: "66666666-6666-4666-8666-666666666666",
  artistId: b,
  sourceKind: "social" as const,
  revision: "b".repeat(64),
  url: "https://www.instagram.com/reel/XyznA/",
  document: "The Turn Again chorus was recorded outside as rain fell on a tin roof.",
  attribution: "shared_caption" as const,
};
export const session = {
  ...page,
  id: "77777777-7777-4777-8777-777777777777",
  url: "https://www.youtube.com/watch?v=abcdefghijk",
  attribution: "video_description" as const,
  document: "Red Pencil played harmonium on the studio recording of Turn Again with Day One.",
};
export const album = {
  ...page,
  id: "88888888-8888-4888-8888-888888888888",
  url: "https://reporter.example/album",
  document: "The band called the album Rooms for the places where they wrote it together.",
};
export const brief: ResearchBrief = {
  state: "research",
  target: song,
  missing: ["artist", "track", "discovery"],
  blocked: [],
  discovery: "direct",
  evidence: rankStoryEvidence(song, [page, session, post]),
};
export const draft = {
  kind: "track" as const,
  headline: "Rain on the roof",
  text: "The chorus of Turn Again was recorded outside in the rain.",
  citIndex: 1,
  recommendedArtist: null,
};
