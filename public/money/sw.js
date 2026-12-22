// เปิดแอปได้แม้ไม่มีเน็ต: โหลดจากเน็ตก่อนเสมอ ใช้ของในเครื่องเมื่อโหลดไม่ได้ (ไม่แตะคำขอข้อมูลการเงิน)
const CACHE = "money-shell-1";
const SHELL = ["./", "manifest.webmanifest", "icon-192.png", "icon-512.png"];
const CDN = /^https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com)\//;
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith("money-shell-") && x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const r = e.request; if (r.method !== "GET") return;
  const own = r.url.startsWith(self.registration.scope); if (!own && !CDN.test(r.url)) return;
  if (!own) { e.respondWith(caches.open(CACHE).then(async (c) => (await c.match(r)) || fetch(r).then((x) => { if (x.ok || x.type === "opaque") c.put(r, x.clone()); return x; }))); return; }
  const key = r.mode === "navigate" ? "./" : r;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), old = await c.match(key);
    try { const x = await Promise.race([fetch(r), new Promise((_, no) => setTimeout(() => no(new Error("slow")), old ? 4000 : 60000))]); if (x.ok) c.put(key, x.clone()); return x; }
    catch (err) { if (old) return old; throw err; }
  })());
});
