import { readFile, writeFile, readdir, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';

const LEGACY_STATIC_ENTRIES = [
  'app.js',
  'data.js',
  'domain.js',
  'media.js',
  'pwa.js',
  'styles.css',
  '_headers',
  'article',
  'cart',
  'catalog',
  'contacts',
  'news',
  'search',
  'tecdoc',
  'user',
];

const root = path.resolve('dist');
const base = (process.env.AKB_BASE_PATH || '/').replace(/\/*$/, '/');

if (base === '/') {
  await Promise.all(
    LEGACY_STATIC_ENTRIES.map((entry) => rm(path.join(root, entry), { recursive: true, force: true })),
  );
}

const names = await readdir(path.join(root, 'assets'));
const files = [
  '/',
  '/index.html',
  '/akb/catalog.json',
  '/manifest.webmanifest',
  ...names
    .filter(
      (n) =>
        /^index-.*\.(js|css)$/.test(n) ||
        /\.woff2$/.test(n) ||
        /^(icon-192|icon-512|icon-maskable-512|apple-touch-icon)\.png$/.test(n),
    )
    .map((n) => `/assets/${n}`),
];

const hash = createHash('sha256');
for (const file of files) {
  hash.update(await readFile(path.join(root, file === '/' ? 'index.html' : file.slice(1))));
}
hash.update(base);

const cache = `akb-react-${hash.digest('hex').slice(0, 12)}`;
const routes = JSON.parse(await readFile('route-map.json', 'utf8'));
const legacy = Object.fromEntries(
  routes.map((r) => [decodeURIComponent(r.source).replace(/\/+$/, ''), r.route]),
);

const sw = `'use strict';
const CACHE = ${JSON.stringify(cache)};
const BASE = ${JSON.stringify(base)};
const FILES = ${JSON.stringify(files.map((file) => base + file.slice(1)))};
const LEGACY = ${JSON.stringify(legacy)};

self.addEventListener('install', (event) =>
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()),
  ),
);

self.addEventListener('activate', (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) => (key.startsWith('akb-react-') || key.startsWith('akb-portfolio-')) && key !== CACHE,
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith(BASE + 'api/')) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        let key = '';
        try {
          key = decodeURIComponent(url.pathname.slice(BASE.length - 1))
            .replace(/\\/index\\.html$/, '')
            .replace(/\\/+$/, '');
        } catch {
          key = '';
        }
        if (key && LEGACY[key]) {
          return Response.redirect(new URL(BASE + LEGACY[key], url.origin), 302);
        }
        return (await caches.match(BASE + 'index.html')) || Response.error();
      }),
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
        }
        return response;
      })
      .catch(async () => (await caches.match(request)) || Response.error()),
  );
});
`;

await writeFile(path.join(root, 'sw.js'), sw);
console.log(JSON.stringify({ pwaCache: cache, precache: files.length }));
