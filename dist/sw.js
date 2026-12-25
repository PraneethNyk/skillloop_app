const VERSION='skillloop-2026.12.25-build-14',CACHE=VERSION+'-main',PY=VERSION+'-python';
const CORE=['./','./index.html','./app.css','./boot.js','./app.js','./lesson-data.js','./fieldwork.js','./mastery.js','./notebooks.js','./study.css','./studio.css','./studio.js','./training/notes.jsonl','./training/trainer.js','./training/worker.js','./training/planner.js','./SkillLoop-Training.zip','./practicum.js','./transfer.js','./evidence.js','./SkillLoop-Practicum.zip','./blueprint.js','./build-engine.js','./build-worker.js','./build-lab.js','./builder.css','./SkillLoop-Builder.zip','./catalog.js','./icons.js','./progress.js','./grading.js','./python-worker.js','./notices.txt','./manifest.webmanifest','./assets/chip.webp','./assets/loop.svg','./assets/inter.woff2','./assets/icon-192.png','./assets/icon-512.png','./assets/icon-180.png',...['training','tuning','defence','systems','infra','model','ai','computing','generative','dev','labs','science','python'].map(n=>'./courses/'+n+'.js')];
const PYFILES=['pyodide.js','pyodide.asm.js','pyodide.asm.wasm','pyodide-lock.json','python_stdlib.zip'].map(n=>'./runtime/'+n);
const paths=new Set(CORE.concat(PYFILES).map(n=>new URL(n,self.location).href));
async function fill(name,files){
 const cache=await caches.open(name);
 await cache.addAll(files.map(u=>new Request(new URL(u,self.location),{cache:'reload',credentials:'same-origin',redirect:'error'})));
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
 await fill(CACHE,CORE);
 try{await fill(PY,PYFILES)}catch{}
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('skillloop-')&&key!==CACHE&&key!==PY)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 const r=e.request;
 if(r.method!=='GET'||r.headers.has('range'))return;
 const url=new URL(r.url);url.hash='';url.search='';
 if(!paths.has(url.href))return;
 e.respondWith((async()=>{
  const cache=await caches.open(PYFILES.some(x=>url.href===new URL(x,self.location).href)?PY:CACHE);
  const cached=await cache.match(url.href);
  try{
   if(cached)return cached;
   const res=await fetch(r);
   if(res.ok&&!res.redirected&&res.type==='basic')await cache.put(url.href,res.clone()).catch(()=>{});
   return res;
  }catch{if(r.mode==='navigate')return caches.match('./index.html');return Response.error()}
 })())
});
self.addEventListener('message',e=>{if(e.data==='status')e.waitUntil((async()=>{
 const cache=await caches.open(PY);
 if((await cache.keys()).length<PYFILES.length){try{await fill(PY,PYFILES)}catch{}}
 e.source?.postMessage({offline:(await cache.keys()).length===PYFILES.length?'Ready offline, including Python labs.':'Lessons ready offline. Python needs a connection.'});
})())});
