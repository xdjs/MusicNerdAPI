import { searchEditorialCandidates } from "../lib/search/searchEditorialCandidates.ts";
import { planArtistResearchQueries } from "../lib/vault/planArtistResearchQueries.ts";
if (process.env.VERCEL_ENV !== "preview" || process.env.VERCEL_GIT_COMMIT_REF !== "codex/editorial-lane-smoke") process.exit(1);
const fixtures = [
  {name:"Cherele",releases:["Radical","TALE OF AN UNDERDOG"]},
  {name:"TK",handles:["tkthelegend","TKtheLegend"],releases:["ANIMAL"]},
  {name:"Hazelgrove",releases:["4 PM"]},
];
await Promise.all(fixtures.map(async (fixture)=>{
  const query = planArtistResearchQueries(fixture).find(x=>x.lane==="editorial")?.query;
  if (!query) return;
  const hits=await searchEditorialCandidates(query);
  console.log("EDITORIAL_LANE",JSON.stringify({artist:fixture.name, query, results:hits?.map(x=>({title:x.title,url:x.url}))??null}));
}));
// This branch must never ship a runnable app.
process.exit(1);
