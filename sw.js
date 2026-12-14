/* Service worker : garde une copie du site sur l'appareil pour que l'administration s'ouvre même sans connexion.
   Réseau d'abord (on voit toujours la version à jour quand GitHub répond), copie locale en secours.
   Les appels à l'API GitHub (autre domaine) ne passent pas par ici : ils sont gérés par l'administration elle-même. */
// build /*V*/
const CACHE = 'asa-planning';
const FILES = /*FILES*/[]/*FILES*/; // remplacé à la construction par la liste des fichiers du site
const DELAI = 8000;

const cle = u => u.origin + u.pathname; // sans « ?v=… » : une copie par fichier, quelle que soit la version demandée

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(FILES.map(async f => {
      try { const u = new URL(f, self.registration.scope), r = await fetch(u, { cache: 'reload' }); if (r.status === 200) await c.put(cle(u), r); } catch { }
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => { e.waitUntil(self.clients.claim()); });

async function reseauDabord(req) {
  const u = new URL(req.url), c = await caches.open(CACHE);
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), DELAI);
    let r; try { r = await fetch(req, { signal: ctl.signal }); } finally { clearTimeout(t); }
    if (r.status < 500) { if (r.status === 200 && r.type === 'basic') c.put(cle(u), r.clone()).catch(() => { }); return r; }
  } catch { }
  return (await c.match(cle(u))) || Response.error();
}
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || !u.href.startsWith(self.registration.scope) || r.headers.has('range')) return;
  e.respondWith(reseauDabord(r));
});
