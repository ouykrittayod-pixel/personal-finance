const CACHE='money-shell-legacy-20270101-r1'
const pages=['./','book.html','book.html?view=sync','money.css?v=201','money.js?v=201','index.html','legacy.html','money.css','money.js','ledger.js','reports.js','manifest.webmanifest','wallet.png','icon-192.png','icon-512.png']
const assets=pages.map(p=>new URL(p,self.registration.scope).href)
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const c=await caches.open(CACHE)
 await c.addAll(assets.map(url=>new Request(url,{cache:'reload'})))
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('money-shell-')&&key!==CACHE)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const r=event.request
 if(r.method!=='GET'||!assets.includes(r.url))return
 event.respondWith((async()=>{
 const cache=await caches.open(CACHE)
 return await cache.match(r)||fetch(r)
 })())
})
