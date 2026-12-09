// Notenretter: Service Worker für Push-Erinnerungen (kein Offline-Cache, die Seite lädt wie bisher)
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener("push", function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "Notenretter", {
    body: d.body || "",
    tag: d.tag || "notenretter",
    icon: "icon-192.png",
    badge: "icon-192.png",
    data: { url: d.url || "./#kanti" }
  }));
});

self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var ziel = new URL((e.notification.data && e.notification.data.url) || "./#kanti", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (liste) {
    for (var i = 0; i < liste.length; i++) {
      var c = liste[i];
      if (c.url.indexOf(self.registration.scope) === 0 && "focus" in c) return c.focus();
    }
    return self.clients.openWindow(ziel);
  }));
});
