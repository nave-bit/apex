/* APEX — service worker minimal : notifications de fin de repos.
   (Aucune mise en cache : l'appli reste toujours à jour.) */
let pending = null; // jeton du repos en cours (le dernier programmé gagne)

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("message", (e) => {
  const d = e.data || {};
  if (d.type === "cancel") { pending = null; return; }
  if (d.type !== "rest") return;
  const token = d.token; pending = token;
  // waitUntil garde le service worker éveillé pendant le repos (jusqu'à quelques minutes).
  e.waitUntil(new Promise((resolve) => {
    setTimeout(async () => {
      if (pending !== token) return resolve();
      const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const visible = wins.some((w) => w.visibilityState === "visible");
      if (!visible) {
        await self.registration.showNotification("Repos terminé 💪", {
          body: d.body || "C'est reparti pour la série suivante !",
          tag: "apex-rest", renotify: true, vibrate: [200, 100, 200], icon: "/icon.svg", badge: "/icon.svg",
        });
      }
      resolve();
    }, Math.max(0, d.ms || 0));
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((ws) => ws.length ? ws[0].focus() : self.clients.openWindow("/")));
});
