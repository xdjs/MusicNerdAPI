import {
  corroboratesArtistHomepage,
  websiteDestinationKey,
} from "@/lib/sources/websiteDestinationKey";
import { normalizeLoreDiscoveryUrl } from "@/lib/sources/normalizeLoreDiscoveryUrl";
import { isMusicSource } from "@/lib/musicLinks/isMusicSource";
import { nameIsAmbiguousInDirectory } from "@/lib/identity/nameIsAmbiguousInDirectory";
import { inferTypeFromUrl } from "@/lib/sources/inferTypeFromUrl";
import type { RelevanceVerdict } from "@/lib/relevance/types";
import { classifyFetchedSource } from "@/lib/sources/classifyFetchedSource";
import { nameAppearsIn } from "@/lib/sources/nameAppearsIn";
import { normalizeSourceType } from "@/lib/sources/normalizeSourceType";
import { insertVaultSource } from "@/lib/vault/insertVaultSource";
import { isArtistOwnDomain } from "@/lib/vault/isArtistOwnDomain";
import { outOfBudget } from "@/lib/vault/outOfBudget";
import type { ReadCandidate, SearchRun } from "@/lib/vault/types";
import { recordSavedSource } from "@/lib/vault/recordSavedSource";

/**
 * Files a page as a vault source, or drops it. Only readable pages with an
 * affirmative identity verdict retain extracted source text. Name matches
 * may retain an unverified lead, but cannot establish the artist's identity.
 *
 * @param run - The run; saved sources and counts are updated.
 * @param candidate - The search hit and its page.
 * @param verdict - The judge's verdict on the page.
 * @returns "stop" when out of time before inserting. Throws a failed write for a durable run.
 */
export async function saveCandidateSource(
  run: SearchRun,
  { result, page }: ReadCandidate,
  verdict: RelevanceVerdict | undefined,
): Promise<"stop" | void> {
  if (/^[a-z0-9]{1,3}$/i.test(run.artistName.trim()) && verdict !== "about-artist") {
    run.counts.dropped++;
    return;
  }
  const music = isMusicSource({
    ...result,
    podcastEpisodeKey: page.podcastEpisode?.podcastEpisodeKey,
  });
  if (
    music &&
    (verdict !== "about-artist" || (await nameIsAmbiguousInDirectory(run.artistId, run.artistName)))
  ) {
    run.counts.dropped++;
    return;
  }
  // Some feeds are served from ordinary-looking URLs.
  const body = (page.fullText ?? page.extractedText ?? "").trimStart();
  if (body.startsWith("<?xml") || body.startsWith("<rss")) {
    console.log(`[vaultWebSearch] Skipping XML document: ${result.url.slice(0, 100)}`);
    run.counts.dropped++;
    return;
  }
  const classified = classifyFetchedSource(page, run.artistName, {
    requireFullName: !isArtistOwnDomain(result.url, run.artistName),
    identityConfirmed: verdict === "about-artist",
  });
  const unreadable =
    classified === "lead" && (!page.extractedText || page.extractedText.trim().length < 200);
  if (unreadable) {
    const evidence = `${result.title ?? ""} ${result.snippet ?? ""}`;
    if (!nameAppearsIn(evidence, run.artistName, { requireFullName: true })) {
      console.log(
        `[vaultWebSearch] Unreadable and its title is not about "${run.artistName}", dropping: ${String(result.title ?? result.url).slice(0, 70)}`,
      );
      run.counts.dropped++;
      return;
    }
  }
  if (classified === "dead") {
    console.warn(
      `[vaultWebSearch] Dropping unreachable/irrelevant URL (status ${page.status}): ${result.url.slice(0, 120)}`,
    );
    run.counts.dropped++;
    return;
  }
  const isVerified = classified === "verified" && verdict === "about-artist";
  if (result.type === "website" && !isVerified) {
    run.counts.dropped++;
    return;
  }
  const identityAssessed =
    isVerified && !(await nameIsAmbiguousInDirectory(run.artistId, run.artistName));
  const officialHomepage =
    result.type === "website" ||
    (identityAssessed &&
      isArtistOwnDomain(result.url, run.artistName) &&
      corroboratesArtistHomepage(
        result.url,
        page.outboundLinks ?? [],
        run.artist,
        run.provisional,
      ));
  try {
    if (outOfBudget(run, "source insertion")) return "stop";
    const source = await insertVaultSource({
      identityAssessed,
      artistId: run.artistId,
      url: result.url,
      // The page is the authority on its own title and description.
      title: (isVerified ? page.title : null) ?? result.title,
      snippet: (isVerified ? page.snippet : undefined) ?? result.snippet ?? "",
      type: music
        ? "music"
        : officialHomepage
          ? "website"
          : inferTypeFromUrl(result.url) === "data"
            ? "data"
            : normalizeSourceType(result.type ?? "article"),
      status: "pending",
      extractedText: isVerified ? page.extractedText : null,
      ogImage: page.ogImage ?? null,
      ...(isVerified ? page.podcastEpisode : null),
      publishedAt: page.publishedAt ?? null,
    });
    if (source) {
      recordSavedSource(run, source);
      const video = page.publisherVideo;
      // The publisher establishes the link, not the video's transcript or contents.
      // A regular search hit takes precedence, even if rejected on that path.
      if (
        isVerified &&
        !music &&
        video &&
        !run.publisherVideoQueued &&
        nameAppearsIn(video.title, run.artistName, { requireFullName: true })
      ) {
        const videoKey = normalizeLoreDiscoveryUrl(video.url);
        if (!run.existingUrls.has(videoKey) && !outOfBudget(run, "publisher video review")) {
          run.existingUrls.add(videoKey);
          const lead = await insertVaultSource({
            artistId: run.artistId,
            url: video.url,
            title: video.title,
            type: "video",
            status: "pending",
            extractedText: null,
            ogImage: null,
            snippet: "Video embedded by the publisher. Transcript not verified.",
            publishedAt: null,
          });
          if (lead) {
            run.publisherVideoQueued = true;
            recordSavedSource(run, lead);
          }
        }
      }
      const key = officialHomepage ? websiteDestinationKey(result.url) : null;
      if (key) run.websiteDestinationKeys?.add(key);
    }
  } catch (e) {
    console.error("[vaultWebSearch] Failed to insert source:", result.url, e);
    if (run.requireComplete) throw e;
  }
}
