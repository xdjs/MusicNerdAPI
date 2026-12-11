if (process.env.VERCEL_ENV !== "preview" || process.env.VERCEL_GIT_COMMIT_REF !== "codex/editorial-retrieval-benchmark") process.exit(1);
const cases = [
  {key:"cherele", query:'"Cherele" rapper interview Florida music', baselineQuery:'"Cherele" musician interview magazine podcast', hits: [
    [/lasentinel\.net\/.*cherele/,/youtube\.com\/watch\?v=G81EtsIxsew/,/csquared\.info\/cherele-releases-new-single-radical/],
  ].flat()},
  {key:"tk",query:'"TK The Legend" singer producer interview', baselineQuery:'"TK The Legend" musician interview magazine podcast', hits:[/musicconnection\.com\/hip-hop-roundtable-2026/,/1883magazine\.com\/(?!tag\/).*tk-the-legend/i]},
  {key:"hazelgrove",query:'"Hazelgrove" Richmond music interview', baselineQuery:'"Hazelgrove" musician interview magazine podcast', hits:[/feelgoodrva\.com\/sumnslight/]},
];
const providers = [
  {name:"tavily",url:"https://api.tavily.com/search",key:process.env.TAVILY_API_KEY,headers:k=>({Authorization:`Bearer ${k}`}),body:query=>({query,search_depth:"basic",max_results:8})},
  {name:"exa",url:"https://api.exa.ai/search",key:process.env.EXA_API_KEY,headers:k=>({"x-api-key":k}),body:query=>({query,type:"auto",numResults:8})},
];
const tasks = providers.flatMap(p=>cases.flatMap(c=>[["anchored",c.query],["generic",c.baselineQuery]].map(([variant,query])=>({p,c,variant,query}))));
await Promise.all(tasks.map(async ({p,c,variant,query})=>{
  let status="unconfigured", urls=[];
  if (p.key) {
    try {
      const res = await fetch(p.url, {method:"POST",headers:{"Content-Type":"application/json",...p.headers(p.key)},body:JSON.stringify(p.body(query)),signal:AbortSignal.timeout(10000)});
      status=String(res.status);
      if(res.ok) {
        const data=await res.json();
        if(Array.isArray(data.results)) urls=data.results.slice(0,8).map(r=>String(r.url??""));
      }
    } catch {status="request_failed";}
  }
  const rows=urls.map(url=>{try {const u=new URL(url);return u.hostname+u.pathname+(u.hostname.endsWith("youtube.com")?u.search:"");}catch{return "";}});
  console.log("EDITORIAL_BENCH",JSON.stringify({provider:p.name,artist:c.key,variant,status,ranks:c.hits.map(rx=>urls.findIndex(u=>rx.test(u))+1),rows}));
}));
process.exit(1);
