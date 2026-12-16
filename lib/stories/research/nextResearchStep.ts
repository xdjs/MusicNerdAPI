import { selectTrackOriginal } from "./selectTrackOriginal";
import { preparationSchema, researchPolicySchema } from "./schemas";
import type { ResearchStep } from "./types";

import { noRetrieval } from "./noRetrieval";
import { researchStepKey } from "./researchStepKey";
import { providerSteps } from "./providerSteps";
import { chooseResearchStep } from "./chooseResearchStep";

/**
 * Private advisory planner for a worker, never a reservation or a way to run a provider.
 * Supply only verified, permitted account scopes and current per-request price ceilings.
 * Each decision covers one missing question. A new item must return through ingestion.
 */
export function nextResearchStep(input: unknown, policy: unknown, now = new Date()): ResearchStep {
  const view = preparationSchema.safeParse(input);
  const plan = researchPolicySchema.safeParse(policy);
  if (!view.success || !plan.success || !Number.isFinite(now.getTime()))
    return noRetrieval("review_policy");
  if (view.data.state === "covered") return noRetrieval("reuse");
  if (view.data.state === "identity") return noRetrieval("review_identity");
  const { target, missing, evidence, blocked, discovery } = view.data;
  const { kind, scopes } = plan.data;
  const ids = target.artists.map(a => a.id).sort();
  if (Object.values(scopes).some(account => !account || !ids.includes(account.artistId)))
    return noRetrieval("review_policy");
  if (blocked.includes(kind)) return noRetrieval("review_identity");
  if (!missing.includes(kind)) return noRetrieval("reuse");
  const track = kind === "track" || (kind === "discovery" && discovery === "direct");
  const work = track ? target.recording : kind === "album" ? target.release : null;
  if ((track || kind === "album") && !work) return noRetrieval("review_identity");
  // A biography lookup belongs to one primary, even on a joint release.
  const { focusArtistId } = plan.data;
  if (focusArtistId && (work || !ids.includes(focusArtistId))) return noRetrieval("review_policy");
  const postOwner = plan.data.permalink ? scopes.instagram?.artistId : undefined;
  const focus = work ? null : (focusArtistId ?? postOwner ?? target.artists[0].id);
  const relevant = (id: string) => !focus || id === focus;
  const topic = researchStepKey(kind, work?.id ?? focus);
  const candidates: ResearchStep[] = [];
  const sources = evidence.filter(e =>
    track ? e.lead === "recording" : kind === "album" ? e.lead === "release" : relevant(e.artistId),
  );
  const references = track ? (view.data.references ?? []) : [];
  const originals = [...sources, ...references];
  if (originals.length)
    candidates.push(
      noRetrieval(
        "check_stored",
        researchStepKey(topic, "stored", originals.map(s => s.revision).sort()),
      ),
    );
  // Credits can resolve a narrow role question without a provider. Keep exact
  // attributions for a reviewer, never send a person's credit as a search term.
  if (track && view.data.credits?.length)
    candidates.push(
      noRetrieval(
        "check_credits",
        researchStepKey(
          topic,
          "credits",
          view.data.credits.map(c => researchStepKey(c)).sort(),
          ...(view.data.creditContext ?? [])
            .map(c => researchStepKey(c.sourceId, c.sourceRevision, c.creditedAs))
            .sort(),
        ),
      ),
    );
  // A same-title source from the overlapping artist cannot choose a version.
  // Review unambiguous evidence from another billed account first, if available.
  const collision = track && target.artists.some(a => a.recordingConflict);
  if (collision && !candidates.length) return noRetrieval("review_identity");
  if (track && plan.data.album) {
    const url = selectTrackOriginal(target, plan.data.album);
    if (!url) return noRetrieval("review_policy");
    if (!originals.some(e => e.url === url))
      candidates.push({
        action: "read_original",
        units: 1,
        maxMicros: 0,
        key: researchStepKey("linked", work?.id, url),
        targetUrl: url,
      });
  }

  const next = providerSteps(view.data, plan.data, topic, focus, work, track);
  if (!next) return noRetrieval("review_policy");
  return chooseResearchStep([...candidates, ...next], plan.data, collision, now);
}
