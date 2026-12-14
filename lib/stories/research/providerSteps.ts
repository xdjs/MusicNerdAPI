import { normalizeHandle } from "@/lib/instagram/normalizeHandle";
import { researchPolicySchema } from "./schemas";
import type { ResearchStep } from "./types";

import { researchStepKey } from "./researchStepKey";
import type { z } from "zod";
import type { ResearchBrief } from "./types";
type Plan = z.infer<typeof researchPolicySchema>;

/** Rank further retrievals. Null means the requested permalink lacks authority or pricing. */
export function providerSteps(
  view: ResearchBrief,
  plan: Plan,
  topic: string,
  focus: string | null,
  work: ResearchBrief["target"]["recording"],
  track: boolean,
) {
  const { scopes, prices, targetWindow, kind, permalink, allowHistory } = plan;
  const { target, evidence } = view;
  const references = track ? (view.references ?? []) : [];
  const relevant = (id: string) => !focus || id === focus;
  const candidates: ResearchStep[] = [];
  const { youtube, instagram } = scopes;
  const handle =
    instagram && relevant(instagram.artistId)
      ? [instagram.accountId, normalizeHandle(instagram.handle)]
      : null;
  if (permalink) {
    if (!handle || !prices.instagram_post) return null;
    if (![...evidence, ...references].some(e => e.url === permalink))
      candidates.push({
        action: "instagram_post",
        units: 1,
        maxMicros: prices.instagram_post,
        key: researchStepKey("post", handle, permalink),
        targetUrl: permalink,
      });
  }
  if (targetWindow === "recent") {
    if (youtube && relevant(youtube.artistId) && youtube.quotaUnits >= 1)
      candidates.push({
        action: "youtube_uploads",
        units: 1,
        maxMicros: 0,
        key: researchStepKey("uploads", youtube.channelId),
      });
    if (handle && prices.instagram_profile)
      candidates.push({
        action: "instagram_profile",
        units: 1,
        maxMicros: prices.instagram_profile,
        key: researchStepKey("profile", handle),
      });
  }
  const quoted = (s: string) => JSON.stringify(s.slice(0, 160));
  const artists = target.artists
    .filter(a => relevant(a.id))
    .slice(0, 3)
    .map(a => quoted(a.name))
    .join(" ");
  const question = (work ? quoted(work.title) + " " : "") + artists;
  const intent =
    kind === "artist"
      ? "music interview creative process"
      : kind === "album"
        ? "album liner notes recording"
        : kind === "discovery"
          ? "collaboration studio credits"
          : "song story producer recording";
  if (prices.exa)
    candidates.push({
      action: "exa",
      units: 1,
      maxMicros: prices.exa,
      key: researchStepKey(topic, "exa"),
      query: question + " " + intent,
    });
  if (prices.tavily_advanced)
    candidates.push({
      action: "tavily_advanced",
      units: 1,
      maxMicros: prices.tavily_advanced,
      key: researchStepKey(topic, "tavily"),
      query:
        question +
        (work ? " interview OR credits OR studio notes" : " interview OR profile OR live show"),
    });
  if (targetWindow === "historical" && handle && work && allowHistory && prices.instagram_history)
    candidates.push({
      action: "instagram_history",
      units: 1,
      maxMicros: prices.instagram_history,
      key: researchStepKey("history", handle, work.id),
    });

  return candidates;
}
