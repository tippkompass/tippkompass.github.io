/* Offline spielen: alle Dateien einmal laden, neue Version ersetzt die alte */
const C="fairway-1159bf97a7",F=["bark-birch.jpg", "bark-oak.jpg", "bark-pine.jpg", "dirt.jpg", "game.js?v=1159bf97a7", "gloock.woff2", "grass.jpg", "icon-180.png", "icon-192.png", "icon-512.png", "index.html", "leaf-ash.webp", "leaf-oak.webp", "leaf-pine.webp", "leute/CH.webp", "leute/F01.webp", "leute/F12.webp", "leute/F17.webp", "leute/M01.webp", "leute/M08.webp", "leute/M12.webp", "leute/M13.webp", "leute/M14.webp", "manifest.json", "models.js?v=1159bf97a7", "ort-alp.jpg", "ort-coast.jpg", "ort-lake.jpg", "people.js?v=1159bf97a7", "sofia-cond-800.woff2", "sofia-sans.woff2", "three.min.js", "tuft.webp"];
self.addEventListener("install",e=>e.waitUntil(caches.open(C).then(c=>c.addAll(["./",...F].map(u=>new Request(u,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith("fairway-")&&n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin)return;
 if(e.request.mode==="navigate")e.respondWith(fetch(e.request).catch(()=>caches.match("./",{ignoreSearch:true})));
 else e.respondWith(caches.open(C).then(c=>c.match(e.request)).then(r=>r||fetch(e.request)))});
