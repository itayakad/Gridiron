// Makes the game installable and playable offline.
// Online it always asks for the newest files, so a push to main shows up on the next launch. Offline it uses the last copy.
const CACHE='gridiron-v1';
const FILES=['./','manifest.webmanifest','ui/style.css','ui/app.js','ui/art.js','src/rules.js','src/teams.js','src/match.js','src/league.js','src/players.js','src/tutorial.js','ui/tutorial.js',
  'fonts/lilita-one.woff2','fonts/nunito.woff2','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('gridiron-')&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const r=e.request;
  if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  e.respondWith((async()=>{
    const cache=await caches.open(CACHE),old=await cache.match(r,{ignoreSearch:true})??(r.mode==='navigate'?await cache.match('./'):undefined);
    const fresh=fetch(r.url,{cache:'no-cache',credentials:'same-origin'}).then(async res=>{if(res.ok)await cache.put(r.url,res.clone());return res});
    if(!old)return fresh;
    e.waitUntil(fresh.catch(()=>{}));
    // on a bad connection, don't make anyone wait more than 3 seconds for a file we already have
    return Promise.race([fresh.then(x=>x.ok?x:old),new Promise(ok=>setTimeout(ok,3000,old))]).catch(()=>old);
  })());
});
