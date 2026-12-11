import { planArtistResearchQueries } from "../lib/vault/planArtistResearchQueries.ts";

// One bounded build-only diagnostic. No runtime route or database work.
if (process.env.VERCEL_ENV !== "preview" ||
    process.env.VERCEL_GIT_COMMIT_REF !== "codex/cherele-retrieval-probe") {
  console.log("CHERELE_PROBE skipped: not the dedicated preview branch");
  process.exit(1);
}
const key = process.env.TAVILY_API_KEY?.trim();
if (!key) {
  console.log("CHERELE_PROBE unavailable: no preview provider configuration");
  process.exit(1);
}
const plan = planArtistResearchQueries({
  name: "Cherele", releases: ["Radical", "TALE OF AN UNDERDOG"],
});
if (plan.length !== 5) process.exit(1);
const rows: URL[][] = [];
for (const {query} of plan) {
  const response = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: {"Content-Type":"application/json", Authorization:`Bearer ${key}`},
    body: JSON.stringify({query,include_domains:[],max_results:5}),
    signal: AbortSignal.timeout(6000),
  }).catch(() => null);
  if (!response?.ok) {
    console.log("CHERELE_PROBE provider status:", response?.status ?? "timeout");
    process.exit(1);
  }
  const body = await response.json().catch(() => null);
  if (!Array.isArray(body?.results)) {
    console.log("CHERELE_PROBE provider returned an unexpected response");
    process.exit(1);
  }
  rows.push(body.results.slice(0,5).flatMap((item:{url?:unknown}) => {
    if (typeof item?.url !== "string") return [];
    try { const u = new URL(item.url); return u.protocol==="https:" ? [u] : []; }
    catch { return []; }
  }));
}
const interleaved = Array.from({length:5}, (_,i) => rows.flatMap(r => r[i] ? [r[i]] : [])).flat();
const deduped = [...new Map(interleaved.map(u => [`${u.hostname.replace(/^www\./,"")}${u.pathname.replace(/\/$/,"")}${u.hostname.includes("youtube.com")?u.searchParams.get("v")??"":""}`,u])).values()];
let summary = {
  queries: plan.length,
  unique: deduped.length,
  hosts: [...new Set(deduped.map(u => u.hostname))],
  sentinelRank: deduped.findIndex(u=>u.hostname.endsWith("lasentinel.net") && u.pathname.includes("cherele-looks-back"))+1,
  arkiveRank: deduped.findIndex(u=>u.hostname.endsWith("youtube.com") && u.searchParams.get("v")==="G81EtsIxsew")+1,
  pressRank: deduped.findIndex(u=>u.hostname.endsWith("csquared.info") && u.pathname.includes("cherele-releases-new-single-radical"))+1,
  bodegaRank: deduped.findIndex(u=>u.hostname.endsWith("bodegasync.com") && u.pathname.includes("featured-placement-times-up-by-cherele"))+1,
  instagramRank: deduped.findIndex(u=>u.hostname.endsWith("instagram.com") && /^\/chereleworld\/?$/i.test(u.pathname))+1,
};
console.log("CHERELE_PROBE", JSON.stringify(summary));
// Intentionally do not build or deploy a runnable app from this probe.
process.exit(1);
