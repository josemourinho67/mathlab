// Service worker do Mathlab.
//
// Ao publicar mudanças, aumente VERSION. Se isso for esquecido, CHECK_CONTENT
// ainda compara os arquivos publicados com o cache e oferece a atualização.
const VERSION = '1.0.0';
const PREFIX = 'mathlab-';
const CACHE = `${PREFIX}v${VERSION}`;
const STAGED = `${PREFIX}staged`; // arquivos novos aguardando o usuário aplicar

const PAGE = './';
const ASSETS = [
  PAGE,
  './manifest.webmanifest',
  './css/styles.css',
  './fonts/ui.woff2',
  './fonts/math.woff2',
  './fonts/math-italic.woff2',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './js/main.js',
  './js/pwa.js',
  './js/core/answers.js',
  './js/core/expression.js',
  './js/core/generators.js',
  './js/core/questions.js',
  './js/core/rational.js',
  './js/core/session.js',
  './js/core/settings.js',
  './js/core/stats.js',
  './js/core/storage.js',
  './js/ui/dom.js',
  './js/ui/home.js',
  './js/ui/preferences.js',
  './js/ui/reports.js',
  './js/ui/training.js',
];

const absolute = (path) => new URL(path, self.registration.scope).href;
const PAGE_URL = absolute(PAGE);
const ASSET_URLS = ASSETS.map(absolute);

/** Baixa tudo da rede. Falha por inteiro se um arquivo falhar ou vier de um redirecionamento (tela de login, por exemplo). */
function download(cacheMode) {
  return Promise.all(ASSET_URLS.map(async (url) => {
    const response = await fetch(url, { cache: cacheMode, credentials: 'same-origin' });
    if (!response.ok || response.redirected) throw new Error(`Falha ao baixar ${url}`);
    return [url, response];
  }));
}

async function store(cacheName, entries) {
  const cache = await caches.open(cacheName);
  await Promise.all(entries.map(([url, response]) => cache.put(url, response)));
}

self.addEventListener('install', (event) => {
  // Sem skipWaiting: a versão nova espera o usuário aceitar ou o app ser fechado.
  event.waitUntil(download('reload').then((entries) => store(CACHE, entries)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  url.search = '';
  url.hash = '';
  const isPage = request.mode === 'navigate' && (url.href === PAGE_URL || url.href === absolute('./index.html'));
  const key = isPage ? PAGE_URL : url.href;
  if (!isPage && !ASSET_URLS.includes(key)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(key, { ignoreVary: true })) ?? fetch(request);
  })());
});

/* ---------- atualização sem troca de VERSION ---------- */

/** Texto comparável: na página, só o trecho do app, ignorando o que a hospedagem possa injetar. */
async function fingerprint(url, response) {
  if (url === PAGE_URL) {
    return /<!--app-->[\s\S]*<!--\/app-->/.exec(await response.text())?.[0] ?? '';
  }
  const digest = await crypto.subtle.digest('SHA-256', await response.arrayBuffer());
  return Array.from(new Uint8Array(digest)).join();
}

async function checkContent() {
  const entries = await download('no-cache');
  const cache = await caches.open(CACHE);
  const changed = await Promise.all(entries.map(async ([url, response]) => {
    const cached = await cache.match(url, { ignoreVary: true });
    return !cached || (await fingerprint(url, cached)) !== (await fingerprint(url, response.clone()));
  }));
  if (!changed.includes(true)) return;
  await caches.delete(STAGED);
  await store(STAGED, entries);
  for (const client of await self.clients.matchAll()) client.postMessage({ type: 'CONTENT_READY' });
}

async function applyContent(client) {
  if (await caches.has(STAGED)) {
    const staged = await caches.open(STAGED);
    const entries = await Promise.all(ASSET_URLS.map(async (url) => [url, await staged.match(url, { ignoreVary: true })]));
    if (entries.every(([, response]) => response)) await store(CACHE, entries);
    await caches.delete(STAGED);
  }
  client?.postMessage({ type: 'CONTENT_APPLIED' });
}

self.addEventListener('message', (event) => {
  const type = event.data?.type;
  if (type === 'SKIP_WAITING') self.skipWaiting();
  // Sem conexão a checagem falha em silêncio e é repetida na próxima abertura.
  if (type === 'CHECK_CONTENT') event.waitUntil(checkContent().catch(() => {}));
  if (type === 'APPLY_CONTENT') event.waitUntil(applyContent(event.source));
});
