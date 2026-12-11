/* Service worker Absensi QR. Naikkan nomor versi saat berkas aplikasi diperbarui. */
const V = "absensi-qr-v10.4.0";
const SHELL = ["./", "index.html", "manifest.webmanifest", "panduan-instal.html",
  "icon-192.png","logo-pala10.png", "icon-512.png", "maskable-512.png", "apple-touch-icon.png", "logo-sekolah.png"];
const CDN = [
  "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/jsQR/1.4.0/jsQR.min.js"
];

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(V);
    await c.addAll(SHELL.map(u => new Request(u, { cache: "reload" })));
    await Promise.all(CDN.map(u => fetch(u, { mode: "cors" }).then(r => r.ok && c.put(u, r)).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener("message", e => {
  if (e.data && e.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith("absensi-qr-") && k !== V).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Halaman dan berkas sendiri: ambil dari internet dulu (selalu versi terbaru),
  // cache hanya dipakai saat tidak ada sinyal
  if (req.mode === "navigate" || url.origin === location.origin) {
    e.respondWith((async () => {
      const c = await caches.open(V);
      try {
        const r = await fetch(req, { cache: "no-cache" });
        if (r.ok) c.put(req, r.clone());
        return r;
      } catch (err) {
        const hit = await c.match(req, { ignoreSearch: true }) || (req.mode === "navigate" && await c.match("index.html"));
        return hit || new Response(req.mode === "navigate" ? "Offline" : "", { status: req.mode === "navigate" ? 503 : 504 });
      }
    })());
    return;
  }

  // Pustaka dan font dari luar: cache dulu, simpan saat pertama kali diambil
  if (/cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com/.test(url.host)) {
    e.respondWith((async () => {
      const c = await caches.open(V);
      const hit = await c.match(req);
      if (hit) return hit;
      try { const r = await fetch(req); if (r.ok || r.type === "opaque") c.put(req, r.clone()); return r; }
      catch (err) { return new Response("", { status: 504 }); }
    })());
  }
});
