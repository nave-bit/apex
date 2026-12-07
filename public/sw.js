/* APEX — service worker
   1) Mode hors-ligne : l'appli s'ouvre et fonctionne sans réseau (à la salle).
      - Page : réseau d'abord (toujours la dernière version quand il y a du réseau),
        copie en cache en secours.
      - Fichiers de l'appli (/assets/…, nommés avec un hash) : cache d'abord.
        La liste complète vient de /asset-manifest.json (généré par vite.config.js) : elle
        inclut les écrans chargés à la demande et les emblèmes, absents du HTML.
      - Supabase (synchro) et YouTube : jamais mis en cache.
   2) Notifications de fin de repos. */
const CACHE = "apex-v8";
const CORE = ["/", "/manifest.json", "/exercices.json", "/favicon-32.png", "/apple-touch-icon.png", "/icon-192.png", "/icon-512.png", "/icon-maskable-512.png", "/logo-splash.webp", "/logo-wordmark.webp"];
const assetsIn = (html) => [...new Set((html.match(/\/assets\/[^"'\s)]+/g) || []))];
// Manifeste des fichiers du build ({ precache, all }) ; null si indisponible (hors-ligne, dev).
async function readManifest() {
  try {
    const res = await fetch("/asset-manifest.json", { cache: "no-store" });
    if (!res.ok) return null;
    const m = await res.json();
    const list = (v) => (Array.isArray(v) ? v.filter((u) => typeof u === "string" && u.startsWith("/assets/")) : []);
    return { precache: list(m.precache), all: list(m.all) };
  } catch { return null; }
}

// Met en cache la page + tous les fichiers qu'elle référence.
async function cacheApp() {
  const cache = await caches.open(CACHE);
  await Promise.all(CORE.map((u) => cache.add(new Request(u, { cache: "reload" })).catch(() => {})));
  try {
    const html = await (await fetch("/", { cache: "reload" })).text();
    const m = await readManifest();
    const urls = [...new Set([...assetsIn(html), ...(m ? m.precache : [])])];
    await Promise.all(urls.map((u) => cache.add(u).catch(() => {})));
  } catch {}
}
// Supprime les anciens fichiers /assets/ qui ne sont plus utilisés par la version actuelle.
// Sans manifeste, on ne supprime rien (sinon on effacerait les écrans chargés à la demande).
async function pruneAssets(html, manifest) {
  if (!manifest || !manifest.all.length) return;
  const keep = new Set([...assetsIn(html), ...manifest.all].map((u) => new URL(u, self.location.origin).href));
  const cache = await caches.open(CACHE);
  for (const req of await cache.keys()) {
    if (new URL(req.url).pathname.startsWith("/assets/") && !keep.has(req.url)) await cache.delete(req);
  }
}

self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(cacheApp()); });
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

// ignoreVary : le serveur peut renvoyer "Vary: Origin" ; sans ça, la copie en cache ne serait pas retrouvée hors-ligne.
const MATCH = { ignoreVary: true };
const timeout = (ms) => new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms));

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Page (ouverture de l'appli) : réseau d'abord, cache si pas de réseau / réseau trop lent.
  if (req.mode === "navigate") {
    e.respondWith((async () => {
      try {
        const res = await Promise.race([fetch(req), timeout(4000)]);
        if (res && res.ok) {
          const copy = res.clone();
          e.waitUntil((async () => {
            const cache = await caches.open(CACHE);
            await cache.put("/", copy.clone());
            const html = await copy.text();
            const m = await readManifest();
            const urls = [...new Set([...assetsIn(html), ...(m ? m.precache : [])])];
            await Promise.all(urls.map((u) => cache.match(u, MATCH).then((hit) => hit || cache.add(u).catch(() => {}))));
            await pruneAssets(html, m);
          })());
        }
        return res;
      } catch {
        return (await caches.match("/", MATCH)) || (await caches.match(req, MATCH)) || Response.error();
      }
    })());
    return;
  }

  // Fichiers de l'appli (hashés, ne changent jamais) : cache d'abord.
  if (url.origin === self.location.origin && url.pathname.startsWith("/assets/")) {
    e.respondWith(caches.match(req, MATCH).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const c = res.clone(); caches.open(CACHE).then((cache) => cache.put(req, c)); }
      return res;
    })));
    return;
  }

  // Icônes, manifest : cache + mise à jour en arrière-plan.
  const sameStatic = url.origin === self.location.origin && /\.(png|svg|json|webp|ico|woff2?)$/.test(url.pathname) && url.pathname !== "/sw.js";
  if (sameStatic) {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req, MATCH);
      // On ne met en cache que des réponses valides (jamais de réponse opaque : contenu non vérifiable).
      const net = fetch(req).then((res) => { if (res && res.ok && res.type !== "opaque") cache.put(req, res.clone()); return res; }).catch(() => null);
      if (hit) { e.waitUntil(net); return hit; }
      return (await net) || Response.error();
    })());
  }
  // Tout le reste (Supabase, YouTube…) : réseau normal, non intercepté.
});

/* ---------------------- Notifications de fin de repos ---------------------- */
let pending = null; // jeton du repos en cours (le dernier programmé gagne)

self.addEventListener("message", (e) => {
  // N'accepte que les messages des pages de l'appli (même origine).
  if (!e.source || !e.source.url || new URL(e.source.url).origin !== self.location.origin) return;
  const d = (e.data && typeof e.data === "object") ? e.data : {};
  if (d.type === "cancel") { pending = null; return; }
  if (d.type !== "rest") return;
  const token = d.token; pending = token;
  const ms = Math.min(Math.max(0, Number(d.ms) || 0), 30 * 60 * 1000); // 30 min max
  const body = typeof d.body === "string" ? d.body.slice(0, 200) : "";
  // waitUntil garde le service worker éveillé pendant le repos (jusqu'à quelques minutes).
  e.waitUntil(new Promise((resolve) => {
    setTimeout(async () => {
      if (pending !== token) return resolve();
      const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const visible = wins.some((w) => w.visibilityState === "visible");
      if (!visible) {
        await self.registration.showNotification("Repos terminé 💪", {
          body: body || "C'est reparti pour la série suivante !",
          tag: "apex-rest", renotify: true, vibrate: [200, 100, 200], icon: "/icon-192.png", badge: "/icon-192.png",
        });
      }
      resolve();
    }, ms);
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((ws) => {
    const mine = ws.filter((w) => new URL(w.url).origin === self.location.origin);
    return mine.length ? mine[0].focus() : self.clients.openWindow("/");
  }));
});
