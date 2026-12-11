if (process.env.VERCEL_ENV !== "preview" || process.env.VERCEL_GIT_COMMIT_REF !== "codex/cherele-video-pilot") process.exit(1);
const key = process.env.EXA_API_KEY?.trim();
if (!key) process.exit(1);
const r = await fetch("https://api.exa.ai/search",{
  method:"POST",
  headers:{"Content-Type":"application/json","x-api-key":key},
  body:JSON.stringify({query:'"Cherele" rapper interview conversation podcast',type:"auto",numResults:8,includeDomains:["youtube.com"]}),
  signal:AbortSignal.timeout(10000),
});
const body = r.ok ? await r.json() : null;
const results = (Array.isArray(body?.results) ? body.results : []).slice(0,8).flatMap(result=>{
  try {
    const u=new URL(result.url);
    if(!["youtube.com","www.youtube.com","m.youtube.com"].includes(u.hostname)) return [];
    return [{url:u.origin+u.pathname+(u.pathname==="/watch"?"?v="+u.searchParams.get("v"):""),title:String(result.title??"").slice(0,150)}];
  } catch { return []; }
});
console.log("VIDEO_PILOT",JSON.stringify({status:r.status,cost:body?.costDollars?.total??null,results}));
process.exit(1);
