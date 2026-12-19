// Guarda a página e a última versão dos números para abrir mesmo sem internet.
const CACHE = 'painel-v6';
const BASE = ['./', 'index.html', 'manifest.webmanifest', 'icone-192.png', 'icone-512.png', 'sync.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;            // capas dos vídeos etc.: direto da internet
  e.respondWith(fetch(e.request, {cache: 'no-cache'}).then(r => {   // sempre confere se há versão nova
    if (r.ok) { const copia = r.clone(); const chave = u.pathname.endsWith('dados.json') ? 'dados.json' : e.request;
      caches.open(CACHE).then(c => c.put(chave, copia)); }
    return r;
  }).catch(() => caches.match(u.pathname.endsWith('dados.json') ? 'dados.json' : e.request)));
});
